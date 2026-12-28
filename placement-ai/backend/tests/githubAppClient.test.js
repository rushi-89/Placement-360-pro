import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { createVerify } from "node:crypto";
import test from "node:test";
import { createGithubAppJwt, getGithubAppConfig, GITHUB_READ_PERMISSIONS } from "../services/githubAppClient.js";

const keys = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" }
});
const configEnv = {
    GITHUB_APP_ID: "123456",
    GITHUB_APP_SLUG: "placement-360",
    GITHUB_APP_CLIENT_ID: "client-id",
    GITHUB_APP_CLIENT_SECRET: "client-secret",
    GITHUB_OAUTH_CALLBACK_URL: "https://api.example.test/github/callback",
    GITHUB_APP_PRIVATE_KEY: keys.privateKey
};

test("requires complete GitHub App configuration", () => {
    assert.throws(() => getGithubAppConfig({}), /GITHUB_APP_ID/);
});

test("normalizes escaped newlines in the private key", () => {
    const config = getGithubAppConfig({
        ...configEnv,
        GITHUB_APP_PRIVATE_KEY: keys.privateKey.replace(/\n/g, "\\n")
    });
    assert.equal(config.privateKey, keys.privateKey.trim());
});

test("creates a short-lived RS256 app JWT", () => {
    const config = getGithubAppConfig(configEnv);
    const now = Date.UTC(2026, 11, 28, 12, 0, 0);
    const token = createGithubAppJwt(config, now);
    const parts = token.split(".");
    assert.equal(parts.length, 3);
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const decoded = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const verifier = createVerify("RSA-SHA256");
    verifier.update(parts[0] + "." + parts[1]);
    verifier.end();
    assert.equal(header.alg, "RS256");
    assert.equal(verifier.verify(keys.publicKey, Buffer.from(parts[2], "base64url")), true);
    assert.equal(decoded.iss, "123456");
    assert.ok(decoded.exp - decoded.iat <= 9 * 60);
});

test("requested GitHub App permissions are read-only", () => {
    assert.deepEqual(GITHUB_READ_PERMISSIONS, {
        metadata: "read",
        contents: "read",
        issues: "read",
        pull_requests: "read"
    });
});
