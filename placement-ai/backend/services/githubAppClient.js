import { createSign } from "node:crypto";

export const GITHUB_API = "https://api.github.com";
export const GITHUB_READ_PERMISSIONS = Object.freeze({
    metadata: "read",
    contents: "read",
    issues: "read",
    pull_requests: "read"
});
const HEADERS = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2026-03-10"
};

export function getGithubAppConfig(env = process.env) {
    const config = {
        appId: String(env.GITHUB_APP_ID || "").trim(),
        slug: String(env.GITHUB_APP_SLUG || "").trim(),
        clientId: String(env.GITHUB_APP_CLIENT_ID || "").trim(),
        clientSecret: String(env.GITHUB_APP_CLIENT_SECRET || "").trim(),
        callbackUrl: String(env.GITHUB_OAUTH_CALLBACK_URL || "").trim(),
        privateKey: String(env.GITHUB_APP_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim()
    };
    const missing = Object.entries({
        GITHUB_APP_ID: config.appId,
        GITHUB_APP_SLUG: config.slug,
        GITHUB_APP_CLIENT_ID: config.clientId,
        GITHUB_APP_CLIENT_SECRET: config.clientSecret,
        GITHUB_OAUTH_CALLBACK_URL: config.callbackUrl,
        GITHUB_APP_PRIVATE_KEY: config.privateKey
    }).filter(([, value]) => !value).map(([key]) => key);

    if (missing.length) {
        const error = new Error("GitHub App is not configured on the server. Missing: " + missing.join(", "));
        error.code = "GITHUB_APP_NOT_CONFIGURED";
        throw error;
    }
    if (!/^[a-z0-9-]+$/i.test(config.slug)) throw new Error("GITHUB_APP_SLUG must be the GitHub App URL slug.");
    if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(config.privateKey)) {
        throw new Error("GITHUB_APP_PRIVATE_KEY must contain the downloaded PEM private key.");
    }
    return config;
}

export function createGithubAppJwt(config, now = Date.now()) {
    const issuedAt = Math.floor(now / 1000) - 60;
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({
        iat: issuedAt,
        exp: issuedAt + 9 * 60,
        iss: config.appId
    })).toString("base64url");
    const unsigned = header + "." + payload;
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    return unsigned + "." + signer.sign(config.privateKey).toString("base64url");
}

export async function githubRequest(url, token, params = {}, extraHeaders = {}, fetchImpl = fetch) {
    const target = new URL(url);
    for (const [key, value] of Object.entries(params || {})) {
        if (value !== undefined && value !== null) target.searchParams.set(key, String(value));
    }
    const response = await fetchImpl(target, {
        headers: { ...HEADERS, Authorization: "Bearer " + token, ...extraHeaders },
        signal: AbortSignal.timeout(20000)
    });
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await response.json() : await response.text();
    if (!response.ok) {
        const error = new Error(data?.message || ("GitHub API request failed with HTTP " + response.status + "."));
        error.response = { status: response.status, data };
        throw error;
    }
    return { data, headers: response.headers, status: response.status };
}

export async function exchangeGithubAuthorizationCode(code, config, fetchImpl = fetch) {
    const response = await fetchImpl("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
            client_id: config.clientId,
            client_secret: config.clientSecret,
            code,
            redirect_uri: config.callbackUrl
        }),
        signal: AbortSignal.timeout(20000)
    });
    const data = await response.json();
    if (!response.ok || !data?.access_token) {
        const error = new Error(data?.error_description || data?.error || "GitHub authorization code exchange failed.");
        error.response = { status: response.status, data };
        throw error;
    }
    // Short-lived user token exists only in memory to identify the installing user.
    return data.access_token;
}

export async function fetchGithubUser(token, fetchImpl = fetch) {
    return (await githubRequest(GITHUB_API + "/user", token, {}, {}, fetchImpl)).data;
}

export async function fetchUserAppInstallations(userToken, fetchImpl = fetch) {
    const installations = [];
    for (let page = 1; page <= 10; page += 1) {
        const result = await githubRequest(
            GITHUB_API + "/user/installations", userToken, { per_page: 100, page }, {}, fetchImpl
        );
        const batch = result.data?.installations || [];
        installations.push(...batch);
        if (batch.length < 100) break;
    }
    return installations;
}

export async function createInstallationAccessToken(installationId, config, repositoryIds = null, fetchImpl = fetch) {
    const appJwt = createGithubAppJwt(config);
    const body = { permissions: GITHUB_READ_PERMISSIONS };
    if (Array.isArray(repositoryIds) && repositoryIds.length) body.repository_ids = repositoryIds.slice(0, 500);
    const result = await githubRequest(
        GITHUB_API + "/app/installations/" + encodeURIComponent(String(installationId)) + "/access_tokens",
        appJwt,
        {},
        { "Content-Type": "application/json" },
        (url, options) => fetchImpl(url, { ...options, method: "POST", body: JSON.stringify(body) })
    );
    if (!result.data?.token) throw new Error("GitHub did not return an installation access token.");
    return result.data.token;
}

export async function fetchInstallationRepositories(installationToken, fetchImpl = fetch) {
    const repositories = [];
    for (let page = 1; page <= 5; page += 1) {
        const result = await githubRequest(
            GITHUB_API + "/installation/repositories",
            installationToken, { per_page: 100, page }, {}, fetchImpl
        );
        const batch = result.data?.repositories || [];
        repositories.push(...batch);
        if (batch.length < 100) break;
    }
    return repositories;
}
