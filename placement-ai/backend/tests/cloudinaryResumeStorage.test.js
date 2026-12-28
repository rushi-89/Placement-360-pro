import assert from "node:assert/strict";
import test from "node:test";
import {
    createCloudinarySignature,
    createPrivateResumeDownloadUrl,
    downloadCloudinaryResume,
    destroyCloudinaryResume,
    getCloudinaryConfig
} from "../services/cloudinaryResumeStorage.js";

test("matches Cloudinary's documented SHA-1 signature example", () => {
    const signature = createCloudinarySignature(
        { timestamp: 1315060510 },
        "abcd"
    );
    assert.equal(signature, "a21ad0f63beb4de2e5575204b79ab90bffb02c10");
});

test("sorts signed parameters alphabetically before hashing", () => {
    const first = createCloudinarySignature(
        { timestamp: 1315060510, public_id: "sample", type: "authenticated" },
        "test-secret"
    );
    const second = createCloudinarySignature(
        { type: "authenticated", public_id: "sample", timestamp: 1315060510 },
        "test-secret"
    );
    assert.equal(first, second);
});

test("uses the legacy MongoDB storage path when no Cloudinary variables are set", () => {
    assert.equal(getCloudinaryConfig({}), null);
});

test("rejects a partially configured Cloudinary environment", () => {
    assert.throws(
        () => getCloudinaryConfig({ CLOUDINARY_CLOUD_NAME: "example" }),
        /partially configured/
    );
});

test("returns Cloudinary credentials only when all required variables exist", () => {
    assert.deepEqual(
        getCloudinaryConfig({
            CLOUDINARY_CLOUD_NAME: "example",
            CLOUDINARY_API_KEY: "123456",
            CLOUDINARY_API_SECRET: "secret"
        }),
        { cloudName: "example", apiKey: "123456", apiSecret: "secret" }
    );
});


test("deletes only the authenticated raw Cloudinary resume asset", async () => {
    const originalFetch = globalThis.fetch;
    let requestUrl = "";
    let requestBody = null;
    globalThis.fetch = async (url, options) => {
        requestUrl = String(url);
        requestBody = options.body;
        return new Response(JSON.stringify({ result: "ok" }), {
            status: 200,
            headers: { "content-type": "application/json" }
        });
    };

    try {
        const result = await destroyCloudinaryResume({
            publicId: "placement360/resumes/student/v2-sample.pdf",
            resourceType: "raw",
            deliveryType: "authenticated"
        }, {
            CLOUDINARY_CLOUD_NAME: "example",
            CLOUDINARY_API_KEY: "123456",
            CLOUDINARY_API_SECRET: "secret"
        });

        assert.equal(result.result, "ok");
        assert.match(requestUrl, /\/raw\/destroy$/);
        assert.equal(requestBody.get("public_id"), "placement360/resumes/student/v2-sample.pdf");
        assert.equal(requestBody.get("type"), "authenticated");
        assert.equal(requestBody.get("invalidate"), "true");
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("does not silently skip deletion when Cloudinary credentials are missing", async () => {
    await assert.rejects(
        () => destroyCloudinaryResume({
            publicId: "placement360/resumes/student/v1-sample.pdf",
            resourceType: "raw",
            deliveryType: "authenticated"
        }, {}),
        /Cloudinary is not configured/
    );
});

test("creates a short-lived signed private download URL for an authenticated raw PDF", () => {
    const now = 1_800_000_000_000;
    const url = new URL(createPrivateResumeDownloadUrl({
        publicId: "placement360/resumes/student/v3-example.pdf",
        format: "pdf",
        resourceType: "raw",
        deliveryType: "authenticated",
        expiresInSeconds: 120
    }, {
        CLOUDINARY_CLOUD_NAME: "example",
        CLOUDINARY_API_KEY: "123456",
        CLOUDINARY_API_SECRET: "secret"
    }, now));

    const timestamp = Math.floor(now / 1000);
    const signedParameters = {
        timestamp,
        public_id: "placement360/resumes/student/v3-example.pdf",
        format: "pdf",
        type: "authenticated",
        expires_at: timestamp + 120
    };
    assert.equal(url.pathname, "/v1_1/example/raw/download");
    assert.equal(url.searchParams.get("public_id"), signedParameters.public_id);
    assert.equal(url.searchParams.get("format"), "pdf");
    assert.equal(url.searchParams.get("type"), "authenticated");
    assert.equal(url.searchParams.get("expires_at"), String(timestamp + 120));
    assert.equal(url.searchParams.get("api_key"), "123456");
    assert.equal(url.searchParams.get("signature"), createCloudinarySignature(signedParameters, "secret"));
});

test("caps private resume download links at five minutes and rejects unsafe asset types", () => {
    const now = 1_800_000_000_000;
    const url = new URL(createPrivateResumeDownloadUrl({
        publicId: "placement360/resumes/student/v1-example.txt",
        format: "txt",
        expiresInSeconds: 3600
    }, {
        CLOUDINARY_CLOUD_NAME: "example",
        CLOUDINARY_API_KEY: "123456",
        CLOUDINARY_API_SECRET: "secret"
    }, now));
    assert.equal(url.searchParams.get("expires_at"), String(Math.floor(now / 1000) + 300));

    assert.throws(() => createPrivateResumeDownloadUrl({
        publicId: "other-folder/file.pdf",
        format: "pdf",
        resourceType: "image",
        deliveryType: "authenticated"
    }, {
        CLOUDINARY_CLOUD_NAME: "example",
        CLOUDINARY_API_KEY: "123456",
        CLOUDINARY_API_SECRET: "secret"
    }), /Invalid authenticated resume download reference/);
});

test("downloads authenticated Cloudinary resume bytes through the backend", async () => {
    const originalFetch = globalThis.fetch;
    let requestedUrl = "";
    globalThis.fetch = async url => {
        requestedUrl = String(url);
        return new Response(Buffer.from("%PDF-test"), {
            status: 200,
            headers: { "content-length": "9" }
        });
    };

    try {
        const buffer = await downloadCloudinaryResume({
            publicId: "placement360/resumes/student/v1-example.pdf",
            format: "pdf"
        }, {
            CLOUDINARY_CLOUD_NAME: "example",
            CLOUDINARY_API_KEY: "123456",
            CLOUDINARY_API_SECRET: "secret"
        });
        assert.equal(buffer.toString("utf8"), "%PDF-test");
        assert.match(requestedUrl, /\/raw\/download\?/);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
