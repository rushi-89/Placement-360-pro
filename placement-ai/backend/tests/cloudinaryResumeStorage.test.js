import assert from "node:assert/strict";
import test from "node:test";
import {
    createCloudinarySignature,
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
