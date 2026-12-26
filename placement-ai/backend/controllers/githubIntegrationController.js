import jwt from "jsonwebtoken";
import {
    createCipheriv,
    createDecipheriv,
    randomBytes
} from "crypto";
import Student from "../models/Student.js";

const GITHUB_API = "https://api.github.com";
const API_HEADERS = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
};

const getEncryptionKey = () => {
    const value = process.env.GITHUB_TOKEN_ENCRYPTION_KEY || "";
    if (!/^[a-f0-9]{64}$/i.test(value)) {
        throw new Error("GitHub token encryption is not configured correctly.");
    }
    return Buffer.from(value, "hex");
};

const encryptToken = token => {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
    return [iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
};

const decryptToken = value => {
    const [ivHex, tagHex, encryptedHex] = String(value || "").split(":");
    if (!ivHex || !tagHex || !encryptedHex) throw new Error("Stored GitHub credential is invalid.");
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(encryptedHex, "hex")), decipher.final()]).toString("utf8");
};

const githubRequest = async (url, token, params, extraHeaders = {}) => {
    const target = new URL(url);
    if (params) {
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null) target.searchParams.set(key, String(value));
        }
    }
    const response = await fetch(target, {
        headers: { ...API_HEADERS, Authorization: `Bearer ${token}`, ...extraHeaders },
        signal: AbortSignal.timeout(20000)
    });
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await response.json() : await response.text();
    if (!response.ok) {
        const error = new Error(data?.message || `GitHub API request failed with HTTP ${response.status}.`);
        error.response = { status: response.status, data };
        throw error;
    }
    return { data, headers: response.headers, status: response.status };
};

const fetchAllRepositories = async token => {
    const repositories = [];
    let page = 1;
    while (true) {
        const response = await githubRequest(`${GITHUB_API}/user/repos`, token, {
            per_page: 100,
            page,
            sort: "updated",
            affiliation: "owner,collaborator,organization_member"
        });
        repositories.push(...response.data);
        if (response.data.length < 100) break;
        page += 1;
    }
    return repositories;
};

const inspectRepository = async (repository, token) => {
    const base = `${GITHUB_API}/repos/${repository.full_name}`;
    const result = {
        githubId: repository.id,
        name: repository.name,
        fullName: repository.full_name,
        description: repository.description || "",
        htmlUrl: repository.html_url,
        primaryLanguage: repository.language || null,
        languages: {},
        topics: repository.topics || [],
        defaultBranch: repository.default_branch || "main",
        isPrivate: Boolean(repository.private),
        isFork: Boolean(repository.fork),
        stars: repository.stargazers_count || 0,
        updatedAt: repository.updated_at || null,
        readmeExcerpt: "",
        rootEntries: [],
        inspectedAt: new Date()
    };

    const [languagesResult, contentsResult, readmeResult] = await Promise.allSettled([
        githubRequest(`${base}/languages`, token),
        githubRequest(`${base}/contents`, token),
        githubRequest(`${base}/readme`, token, undefined, { Accept: "application/vnd.github.raw+json" })
    ]);

    if (languagesResult.status === "fulfilled") result.languages = languagesResult.value.data || {};
    if (contentsResult.status === "fulfilled" && Array.isArray(contentsResult.value.data)) {
        result.rootEntries = contentsResult.value.data.map(entry => entry.name).slice(0, 100);
    }
    if (readmeResult.status === "fulfilled") {
        const data = readmeResult.value.data;
        result.readmeExcerpt = (typeof data === "string" ? data : "").slice(0, 8000);
    }
    return result;
};

const mapGithubError = error => {
    const status = error.response?.status;
    if (status === 401) return "GitHub authorization expired. Please reconnect your account.";
    if (status === 403) return "GitHub API rate limit or permission restriction reached. Please try again later.";
    if (status === 404) return "The requested GitHub resource is no longer available.";
    return error.message || "GitHub request failed.";
};

const syncRepositories = async token => {
    const sourceRepositories = await fetchAllRepositories(token);
    // Keep complete repository metadata; inspect README, languages and root structure
    // for the 50 most recently updated repositories to keep initial API usage bounded.
    const detailed = new Map();
    const candidates = sourceRepositories.slice(0, 50);
    let nextIndex = 0;
    const workers = Array.from({ length: Math.min(5, candidates.length) }, async () => {
        while (nextIndex < candidates.length) {
            const index = nextIndex++;
            try {
                detailed.set(candidates[index].id, await inspectRepository(candidates[index], token));
            } catch (error) {
                console.warn("GitHub repository inspection skipped:", candidates[index].full_name, error.message);
            }
        }
    });
    await Promise.all(workers);

    const repositories = sourceRepositories.map(repository => detailed.get(repository.id) || ({
        githubId: repository.id,
        name: repository.name,
        fullName: repository.full_name,
        description: repository.description || "",
        htmlUrl: repository.html_url,
        primaryLanguage: repository.language || null,
        languages: {},
        topics: repository.topics || [],
        defaultBranch: repository.default_branch || "main",
        isPrivate: Boolean(repository.private),
        isFork: Boolean(repository.fork),
        stars: repository.stargazers_count || 0,
        updatedAt: repository.updated_at || null,
        readmeExcerpt: "",
        rootEntries: [],
        inspectedAt: null
    }));
    return { repositories, repositoryCount: repositories.length };
};

export const startGithubConnection = async (req, res) => {
    try {
        if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_OAUTH_CALLBACK_URL || !process.env.GITHUB_CLIENT_SECRET || !process.env.JWT_SECRET || !process.env.GITHUB_TOKEN_ENCRYPTION_KEY) {
            return res.status(503).json({ success: false, message: "GitHub OAuth is not configured on the server yet." });
        }
        const state = jwt.sign(
            { studentId: req.user.id, purpose: "github-oauth" },
            process.env.JWT_SECRET,
            { expiresIn: "10m" }
        );
        const params = new URLSearchParams({
            client_id: process.env.GITHUB_CLIENT_ID,
            redirect_uri: process.env.GITHUB_OAUTH_CALLBACK_URL,
            scope: "read:user,public_repo",
            state
        });
        return res.status(200).json({
            success: true,
            authorizationUrl: `https://github.com/login/oauth/authorize?${params.toString()}`
        });
    } catch (error) {
        console.error("GitHub OAuth start error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to start GitHub connection." });
    }
};

export const completeGithubConnection = async (req, res) => {
    const frontendUrl = (process.env.FRONTEND_URL || "").replace(/\/+$/, "");
    const redirectWithStatus = (status, reason = "") => {
        const params = new URLSearchParams({ github: status });
        if (reason) params.set("reason", reason);
        return res.redirect(`${frontendUrl}/student-profile?${params.toString()}`);
    };

    try {
        if (!frontendUrl) return res.status(503).send("Frontend URL is not configured.");
        const { code, state, error: oauthError } = req.query;
        if (oauthError) return redirectWithStatus("error", "authorization_cancelled");
        if (!code || !state) return redirectWithStatus("error", "missing_callback_parameters");

        let decoded;
        try {
            decoded = jwt.verify(state, process.env.JWT_SECRET);
        } catch {
            return redirectWithStatus("error", "invalid_or_expired_state");
        }
        if (decoded.purpose !== "github-oauth" || !decoded.studentId) {
            return redirectWithStatus("error", "invalid_state");
        }

        if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET || !process.env.GITHUB_OAUTH_CALLBACK_URL) {
            return redirectWithStatus("error", "oauth_not_configured");
        }

        const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
            method: "POST",
            headers: { Accept: "application/json", "Content-Type": "application/json" },
            body: JSON.stringify({
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code,
                redirect_uri: process.env.GITHUB_OAUTH_CALLBACK_URL
            }),
            signal: AbortSignal.timeout(20000)
        });
        const tokenData = await tokenResponse.json();
        const accessToken = tokenData?.access_token;
        if (!accessToken) return redirectWithStatus("error", "token_exchange_failed");

        const userResponse = await githubRequest(`${GITHUB_API}/user`, accessToken);
        const student = await Student.findOne({ _id: decoded.studentId, role: "student" })
            .select("+githubIntegration.accessTokenEncrypted");
        if (!student) return redirectWithStatus("error", "student_not_found");

        const synced = await syncRepositories(accessToken);
        student.githubIntegration = {
            username: userResponse.data.login,
            profileUrl: userResponse.data.html_url,
            avatarUrl: userResponse.data.avatar_url || "",
            accessTokenEncrypted: encryptToken(accessToken),
            connectedAt: new Date(),
            lastSyncedAt: new Date(),
            repositoryCount: synced.repositoryCount,
            repositories: synced.repositories
        };
        await student.save();
        return redirectWithStatus("connected");
    } catch (error) {
        console.error("GitHub OAuth callback error:", error.response?.data || error.message);
        return redirectWithStatus("error", "connection_failed");
    }
};

export const getGithubIntegrationStatus = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" })
            .select("githubIntegration");
        if (!student?.githubIntegration?.username) {
            return res.status(200).json({ success: true, connected: false });
        }
        const integration = student.githubIntegration;
        const languageTotals = {};
        for (const repository of integration.repositories || []) {
            const languageMap = repository.languages instanceof Map
                ? Object.fromEntries(repository.languages)
                : repository.languages || {};
            for (const [language, bytes] of Object.entries(languageMap)) {
                languageTotals[language] = (languageTotals[language] || 0) + Number(bytes || 0);
            }
        }
        return res.status(200).json({
            success: true,
            connected: true,
            account: {
                username: integration.username,
                profileUrl: integration.profileUrl,
                avatarUrl: integration.avatarUrl,
                connectedAt: integration.connectedAt,
                lastSyncedAt: integration.lastSyncedAt,
                repositoryCount: integration.repositoryCount,
                inspectedRepositoryCount: (integration.repositories || []).filter(item => item.inspectedAt).length,
                languages: Object.keys(languageTotals).sort((a, b) => languageTotals[b] - languageTotals[a]).slice(0, 12)
            },
            repositories: (integration.repositories || []).slice(0, 12).map(repository => ({
                name: repository.name,
                fullName: repository.fullName,
                description: repository.description,
                htmlUrl: repository.htmlUrl,
                primaryLanguage: repository.primaryLanguage,
                topics: repository.topics,
                stars: repository.stars,
                updatedAt: repository.updatedAt,
                isPrivate: repository.isPrivate,
                isFork: repository.isFork,
                inspected: Boolean(repository.inspectedAt)
            }))
        });
    } catch (error) {
        console.error("GitHub status error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load GitHub connection status." });
    }
};

export const syncGithubRepositories = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" })
            .select("+githubIntegration.accessTokenEncrypted");
        if (!student?.githubIntegration?.accessTokenEncrypted) {
            return res.status(400).json({ success: false, message: "Connect your GitHub account before syncing repositories." });
        }
        const token = decryptToken(student.githubIntegration.accessTokenEncrypted);
        const userResponse = await githubRequest(`${GITHUB_API}/user`, token);
        const synced = await syncRepositories(token);
        student.githubIntegration.username = userResponse.data.login;
        student.githubIntegration.profileUrl = userResponse.data.html_url;
        student.githubIntegration.avatarUrl = userResponse.data.avatar_url || "";
        student.githubIntegration.repositories = synced.repositories;
        student.githubIntegration.repositoryCount = synced.repositoryCount;
        student.githubIntegration.lastSyncedAt = new Date();
        await student.save();
        return res.status(200).json({
            success: true,
            message: "GitHub repositories synchronized successfully.",
            repositoryCount: synced.repositoryCount
        });
    } catch (error) {
        console.error("GitHub sync error:", error.response?.data || error.message);
        return res.status(error.response?.status === 401 ? 401 : 502).json({
            success: false,
            message: mapGithubError(error)
        });
    }
};

export const disconnectGithubAccount = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" });
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });
        student.githubIntegration = undefined;
        await student.save();
        return res.status(200).json({ success: true, message: "GitHub account disconnected and imported repository data removed." });
    } catch (error) {
        console.error("GitHub disconnect error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to disconnect GitHub right now." });
    }
};
