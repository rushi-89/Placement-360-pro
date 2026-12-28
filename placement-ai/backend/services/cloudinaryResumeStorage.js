import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

const REQUIRED_ENV = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET"
];

export function getCloudinaryConfig(env = process.env) {
    const supplied = REQUIRED_ENV.filter(key => String(env[key] || "").trim());
    if (supplied.length === 0) return null;

    const missing = REQUIRED_ENV.filter(key => !String(env[key] || "").trim());
    if (missing.length > 0) {
        throw new Error("Cloudinary is partially configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in the backend environment.");
    }

    return {
        cloudName: String(env.CLOUDINARY_CLOUD_NAME).trim(),
        apiKey: String(env.CLOUDINARY_API_KEY).trim(),
        apiSecret: String(env.CLOUDINARY_API_SECRET).trim()
    };
}

export function createCloudinarySignature(parameters, apiSecret) {
    if (!apiSecret) throw new Error("Cloudinary API secret is not configured.");
    const serialized = Object.entries(parameters)
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}=${String(value)}`)
        .join("&");

    return createHash("sha1").update(serialized + apiSecret).digest("hex");
}

function cloudinaryEndpoint(config, resourceType, action) {
    return `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/${action}`;
}

async function readCloudinaryResponse(response) {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.error) {
        const message = payload.error?.message || `Cloudinary request failed with status ${response.status}.`;
        throw new Error(message);
    }
    return payload;
}

/**
 * Upload a resume as an authenticated raw asset.
 * Returns null only when Cloudinary has not been configured at all, allowing
 * the existing MongoDB file-buffer path to remain available during rollout.
 */
export async function uploadResumeBuffer({
    buffer,
    originalName,
    mimeType,
    studentId,
    version
}, env = process.env) {
    const config = getCloudinaryConfig(env);
    if (!config) return null;
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw new Error("The resume file is empty or invalid.");
    }

    const extension = path.extname(originalName || "").toLowerCase();
    const safeExtension = [".pdf", ".docx", ".txt"].includes(extension) ? extension : "";
    if (!safeExtension) throw new Error("Unsupported resume file extension.");

    const publicId = `placement360/resumes/${String(studentId)}/v${version}-${randomUUID()}${safeExtension}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const signedParameters = {
        public_id: publicId,
        timestamp,
        type: "authenticated"
    };
    const signature = createCloudinarySignature(signedParameters, config.apiSecret);

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), path.basename(originalName || `resume${safeExtension}`));
    form.append("api_key", config.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("public_id", publicId);
    form.append("type", "authenticated");
    form.append("signature", signature);

    const response = await fetch(cloudinaryEndpoint(config, "raw", "upload"), {
        method: "POST",
        body: form
    });
    const uploaded = await readCloudinaryResponse(response);

    if (!uploaded.public_id || !uploaded.asset_id) {
        throw new Error("Cloudinary did not confirm the uploaded resume asset.");
    }

    return {
        storageProvider: "cloudinary",
        cloudinaryPublicId: uploaded.public_id,
        cloudinaryAssetId: uploaded.asset_id,
        cloudinaryResourceType: uploaded.resource_type || "raw",
        cloudinaryDeliveryType: uploaded.type || "authenticated"
    };
}

/**
 * Remove a Cloudinary asset that was uploaded by this service but could not
 * be committed as an active MongoDB resume.
 */

/**
 * Build a short-lived Cloudinary private-download URL for an authenticated raw
 * resume. The URL is generated only on the backend after student ownership is
 * checked by the controller and is never persisted.
 */
export function createPrivateResumeDownloadUrl({
    publicId,
    format,
    resourceType = "raw",
    deliveryType = "authenticated",
    expiresInSeconds = 120
}, env = process.env, now = Date.now()) {
    const config = getCloudinaryConfig(env);
    if (!config) throw new Error("Cloudinary is not configured for resume delivery.");
    if (
        !publicId ||
        resourceType !== "raw" ||
        deliveryType !== "authenticated" ||
        !["pdf", "docx", "txt"].includes(String(format || "").toLowerCase())
    ) {
        throw new Error("Invalid authenticated resume download reference.");
    }

    const timestamp = Math.floor(now / 1000);
    const requestedTtl = Number(expiresInSeconds);
    const ttl = Number.isFinite(requestedTtl)
        ? Math.min(300, Math.max(30, Math.floor(requestedTtl)))
        : 120;
    const parameters = {
        timestamp,
        public_id: publicId,
        format: String(format).toLowerCase(),
        type: deliveryType,
        expires_at: timestamp + ttl
    };
    const signature = createCloudinarySignature(parameters, config.apiSecret);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(parameters)) {
        query.set(key, String(value));
    }
    query.set("signature", signature);
    query.set("api_key", config.apiKey);

    return `${cloudinaryEndpoint(config, resourceType, "download")}?${query.toString()}`;
}

/**
 * Retrieve the asset through Cloudinary's signed private-download endpoint.
 * Resumes are limited to 5 MB at upload; the 6 MB delivery cap also protects
 * against malformed or unexpectedly large legacy records.
 */
export async function downloadCloudinaryResume(options, env = process.env) {
    const url = createPrivateResumeDownloadUrl(options, env);
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new Error("Cloudinary could not deliver this resume.");
    }

    const maxBytes = 6 * 1024 * 1024;
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > maxBytes) {
        await response.body?.cancel().catch(() => {});
        throw new Error("The stored resume exceeds the permitted download size.");
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0) {
        throw new Error("Cloudinary returned an empty resume file.");
    }
    if (buffer.length > maxBytes) {
        throw new Error("The stored resume exceeds the permitted download size.");
    }
    return buffer;
}

export async function destroyCloudinaryResume({
    publicId,
    resourceType = "raw",
    deliveryType = "authenticated"
}, env = process.env) {
    const config = getCloudinaryConfig(env);
    if (!config) throw new Error("Cloudinary is not configured; the stored resume asset cannot be deleted.");
    if (!publicId || resourceType !== "raw" || deliveryType !== "authenticated") {
        throw new Error("Invalid Cloudinary resume asset reference.");
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signedParameters = {
        invalidate: true,
        public_id: publicId,
        timestamp,
        type: deliveryType
    };
    const signature = createCloudinarySignature(signedParameters, config.apiSecret);

    const form = new FormData();
    form.append("api_key", config.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("public_id", publicId);
    form.append("type", deliveryType);
    form.append("invalidate", "true");
    form.append("signature", signature);

    const response = await fetch(cloudinaryEndpoint(config, resourceType, "destroy"), {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(15000)
    });
    const result = await readCloudinaryResponse(response);
    if (!["ok", "not found"].includes(result.result)) {
        throw new Error("Cloudinary did not confirm resume cleanup.");
    }
    return result;
}
