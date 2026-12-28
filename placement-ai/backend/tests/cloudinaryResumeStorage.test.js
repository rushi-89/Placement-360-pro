import assert from "node:assert/strict";
import test from "node:test";
import {
    createCloudinarySignature,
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
