import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import {
    GITHUB_API,
    getGithubAppConfig,
    githubRequest,
    exchangeGithubAuthorizationCode,
    fetchGithubUser,
    fetchUserAppInstallations,
    createInstallationAccessToken,
    fetchInstallationRepositories
} from "../services/githubAppClient.js";
import {
    analyzeGithubRepository,
    selectGithubSourceFiles,
    decodeGithubBlobContent
} from "../services/githubRepositoryAnalyzer.js";
import { setGithubSkillSources } from "../utils/resumeSkillSync.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";

const MAX_ANALYSES_PER_SYNC = 10;
const uniqueSkills = values => {
    const output = [];
    const seen = new Set();
    for (const value of values || []) {
        const skill = String(value || "").trim();
        const key = skill.toLowerCase();
        if (skill && !seen.has(key)) {
            seen.add(key);
            output.push(skill);
        }
    }
    return output;
};

const mapGithubError = error => {
    const status = error.response?.status;
    if (status === 401 || status === 404) return "GitHub authorization or app installation is no longer valid. Reinstall the Placement-360 GitHub App.";
    if (status === 403) return "GitHub API rate limit or repository permission restriction reached. Please try again later.";
    return error.message || "GitHub request failed.";
};

const repoBase = fullName =>
    GITHUB_API + "/repos/" + String(fullName || "").split("/").map(encodeURIComponent).join("/");

async function loadInstalledAccounts(userToken, config) {
    const all = await fetchUserAppInstallations(userToken);
    const matches = all.filter(item => String(item.app_id) === String(config.appId));
    if (!matches.length) {
        const error = new Error("Placement-360 GitHub App was not found among your accessible installations.");
        error.code = "GITHUB_APP_NOT_INSTALLED";
        throw error;
    }

    const accounts = [];
    for (const installation of matches) {
        const token = await createInstallationAccessToken(installation.id, config);
        const repositories = await fetchInstallationRepositories(token);
        accounts.push({
            installationId: Number(installation.id),
            accountLogin: installation.account?.login || "",
            accountType: installation.account?.type || "",
            repositoryIds: repositories.map(item => Number(item.id)),
            selectedRepositoryCount: repositories.length,
            repositories
        });
    }
    return accounts;
}

function makeRepoRecord(repository, installation, previous = null) {
    const unchanged = previous &&
        String(previous.pushedAt || previous.updatedAt || "") === String(repository.pushed_at || repository.updated_at || "");
    return {
        githubId: Number(repository.id),
        name: repository.name,
        fullName: repository.full_name,
        description: repository.description || "",
        htmlUrl: repository.html_url,
        primaryLanguage: repository.language || null,
        languages: unchanged ? (previous.languages || {}) : {},
        topics: repository.topics || [],
        defaultBranch: repository.default_branch || "main",
        isPrivate: Boolean(repository.private),
        isFork: Boolean(repository.fork),
        stars: Number(repository.stargazers_count || 0),
        updatedAt: repository.updated_at || null,
        pushedAt: repository.pushed_at || null,
        installationId: Number(installation.installationId),
        installationAccount: installation.accountLogin || "",
        readmeExcerpt: unchanged ? (previous.readmeExcerpt || "") : "",
        rootEntries: unchanged ? (previous.rootEntries || []) : [],
        sourceFiles: unchanged ? (previous.sourceFiles || []) : [],
        contributionMetrics: unchanged ? (previous.contributionMetrics || {}) : {},
        analysis: unchanged ? (previous.analysis || null) : null,
        analysisStatus: unchanged ? (previous.analysisStatus || "pending") : "pending",
        analysisMessage: unchanged ? (previous.analysisMessage || "") : "",
        analysisModel: unchanged ? (previous.analysisModel || "") : "",
        analyzedAt: unchanged ? (previous.analyzedAt || null) : null,
        inspectedAt: unchanged ? (previous.inspectedAt || null) : null
    };
}

async function getPages(url, token, params, maxPages) {
    const items = [];
    let truncated = false;
    for (let page = 1; page <= maxPages; page += 1) {
        const result = await githubRequest(url, token, { ...params, per_page: 100, page });
        const batch = Array.isArray(result.data) ? result.data : [];
        items.push(...batch);
        if (batch.length < 100) break;
        if (page === maxPages) truncated = true;
    }
    return { items, truncated };
}

async function getContributionMetrics(repository, token, username) {
    const base = repoBase(repository.fullName);
    const [commitsResult, pullsResult, issuesResult] = await Promise.allSettled([
        getPages(base + "/commits", token, { author: username }, 3),
        getPages(base + "/pulls", token, { state: "all", sort: "updated", direction: "desc" }, 2),
        getPages(base + "/issues", token, { creator: username, state: "all", sort: "updated", direction: "desc" }, 2)
    ]);
    const commits = commitsResult.status === "fulfilled" ? commitsResult.value.items : [];
    const attributedCommits = commits.filter(item =>
        String(item.author?.login || "").toLowerCase() === username.toLowerCase()
    );
    const pullRequests = pullsResult.status === "fulfilled" ? pullsResult.value.items : [];
    const attributedPulls = pullRequests.filter(item =>
        String(item.user?.login || "").toLowerCase() === username.toLowerCase()
    );
    const issues = issuesResult.status === "fulfilled" ? issuesResult.value.items : [];
    const attributedIssues = issues.filter(item =>
        !item.pull_request && String(item.user?.login || "").toLowerCase() === username.toLowerCase()
    );
    const dates = attributedCommits.map(item =>
        item.commit?.author?.date || item.commit?.committer?.date
    ).filter(Boolean).sort();

    return {
        commitsObserved: attributedCommits.length,
        commitsSampleTruncated: commitsResult.status === "fulfilled" && commitsResult.value.truncated,
        pullRequestsOpenedObserved: attributedPulls.length,
        pullRequestsMergedObserved: attributedPulls.filter(item => Boolean(item.merged_at)).length,
        pullRequestsSampleTruncated: pullsResult.status === "fulfilled" && pullsResult.value.truncated,
        issuesOpenedObserved: attributedIssues.length,
        issuesSampleTruncated: issuesResult.status === "fulfilled" && issuesResult.value.truncated,
        lastObservedCommitAt: dates.length ? dates[dates.length - 1] : null,
        attribution: "GitHub API account attribution; counts are bounded observations where sampleTruncated is true."
    };
}

async function inspectRepository(repository, token, username) {
    const base = repoBase(repository.fullName);
    const [languagesResult, contentsResult, readmeResult, treeResult, metricsResult] = await Promise.allSettled([
        githubRequest(base + "/languages", token),
        githubRequest(base + "/contents", token),
        githubRequest(base + "/readme", token, {}, { Accept: "application/vnd.github.raw" }),
        githubRequest(base + "/git/trees/" + encodeURIComponent(repository.defaultBranch || "main"), token, { recursive: 1 }),
        getContributionMetrics(repository, token, username)
    ]);
    const languages = languagesResult.status === "fulfilled" ? languagesResult.value.data || {} : {};
    const rootEntries = contentsResult.status === "fulfilled" && Array.isArray(contentsResult.value.data)
        ? contentsResult.value.data.map(item => item.name).slice(0, 100) : [];
    const readme = readmeResult.status === "fulfilled" && typeof readmeResult.value.data === "string"
        ? readmeResult.value.data.slice(0, 6000) : "";
    const tree = treeResult.status === "fulfilled" ? treeResult.value.data?.tree || [] : [];
    const descriptors = selectGithubSourceFiles(tree, 8);
    const blobResults = await Promise.allSettled(descriptors.map(async item => {
        const blob = await githubRequest(
            GITHUB_API + "/repos/" + repository.fullName.split("/").map(encodeURIComponent).join("/") + "/git/blobs/" + item.sha,
            token
        );
        return { path: item.path, content: decodeGithubBlobContent(blob.data) };
    }));
    const sourceFiles = blobResults.filter(item => item.status === "fulfilled" && item.value.content)
        .map(item => item.value);
    const analysisResult = await analyzeGithubRepository({
        repository: {
            fullName: repository.fullName,
            description: repository.description,
            primaryLanguage: repository.primaryLanguage,
            topics: repository.topics,
            defaultBranch: repository.defaultBranch
        },
        languages,
        readme,
        sourceFiles
    });

    return {
        languages,
        rootEntries,
        readmeExcerpt: readme.slice(0, 2500),
        sourceFiles: descriptors.map(item => item.path),
        contributionMetrics: metricsResult.status === "fulfilled" ? metricsResult.value : {},
        analysis: analysisResult.analysis,
        analysisStatus: analysisResult.status,
        analysisMessage: analysisResult.message || "",
        analysisModel: analysisResult.analysis?.model || "",
        analyzedAt: analysisResult.analysis?.analyzedAt || null,
        inspectedAt: new Date()
    };
}

async function syncSelectedRepositories(student, config) {
    const previous = new Map((student.githubIntegration.repositories || [])
        .map(item => [String(item.githubId), item]));
    const installations = [];
    const repositories = [];

    for (const oldInstallation of student.githubIntegration.installations || []) {
        const token = await createInstallationAccessToken(oldInstallation.installationId, config);
        const selected = await fetchInstallationRepositories(token);
        const installation = {
            installationId: Number(oldInstallation.installationId),
            accountLogin: oldInstallation.accountLogin,
            accountType: oldInstallation.accountType,
            repositoryIds: selected.map(item => Number(item.id)),
            selectedRepositoryCount: selected.length
        };
        installations.push(installation);
        for (const item of selected) {
            repositories.push(makeRepoRecord(item, installation, previous.get(String(item.id))));
        }
    }

    repositories.sort((a, b) =>
        new Date(b.pushedAt || b.updatedAt || 0) - new Date(a.pushedAt || a.updatedAt || 0)
    );
    const pending = repositories.filter(item =>
        ["pending", "failed", "insufficient_evidence"].includes(item.analysisStatus)
    ).slice(0, MAX_ANALYSES_PER_SYNC);

    const byInstallation = new Map();
    for (const item of pending) {
        const key = String(item.installationId);
        if (!byInstallation.has(key)) byInstallation.set(key, []);
        byInstallation.get(key).push(item);
    }

    const tokens = new Map();
    for (const [installationId, items] of byInstallation.entries()) {
        tokens.set(installationId, await createInstallationAccessToken(
            installationId, config, items.map(item => item.githubId)
        ));
    }

    let cursor = 0;
    const workers = Array.from({ length: Math.min(2, pending.length) }, async () => {
        while (cursor < pending.length) {
            const index = cursor++;
            const item = pending[index];
            try {
                Object.assign(item, await inspectRepository(
                    item,
                    tokens.get(String(item.installationId)),
                    student.githubIntegration.username
                ));
            } catch (error) {
                item.analysisStatus = "failed";
                item.analysisMessage = error.message || "Repository analysis failed.";
            }
        }
    });
    await Promise.all(workers);

    const skills = uniqueSkills(repositories.flatMap(item =>
        (item.analysis?.skillEvidence || []).map(evidence => evidence.skill)
    ));
    student.githubIntegration.installations = installations;
    student.githubIntegration.repositories = repositories;
    student.githubIntegration.repositoryCount = repositories.length;
    student.githubIntegration.lastSyncedAt = new Date();
    setGithubSkillSources(student, skills);

    return {
        repositoryCount: repositories.length,
        analyzedThisBatch: pending.filter(item => item.analysisStatus === "analyzed").length,
        analyzedRepositoryCount: repositories.filter(item => item.analysisStatus === "analyzed").length,
        pendingRepositoryCount: repositories.filter(item =>
            ["pending", "failed", "insufficient_evidence"].includes(item.analysisStatus)
        ).length
    };
}

export const startGithubConnection = async (req, res) => {
    try {
        const config = getGithubAppConfig();
        if (!process.env.JWT_SECRET) {
            return res.status(503).json({ success: false, message: "JWT signing is not configured on the server." });
        }
        const state = jwt.sign(
            { studentId: req.user.id, purpose: "github-app-install" },
            process.env.JWT_SECRET,
            { expiresIn: "10m" }
        );
        const url = new URL("https://github.com/apps/" + config.slug + "/installations/new");
        url.searchParams.set("state", state);
        return res.status(200).json({ success: true, installationUrl: url.toString() });
    } catch (error) {
        return res.status(error.code === "GITHUB_APP_NOT_CONFIGURED" ? 503 : 500).json({
            success: false,
            code: error.code || "GITHUB_CONNECT_ERROR",
            message: error.message || "Unable to start GitHub App installation."
        });
    }
};

export const completeGithubConnection = async (req, res) => {
    const frontendUrl = (process.env.FRONTEND_URL || "").replace(/\/+$/, "");
    const redirectWithStatus = (status, reason = "") => {
        const params = new URLSearchParams({ github: status });
        if (reason) params.set("reason", reason);
        return res.redirect(frontendUrl + "/student-profile?" + params.toString());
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
        if (decoded.purpose !== "github-app-install" || !decoded.studentId) {
            return redirectWithStatus("error", "invalid_state");
        }

        const config = getGithubAppConfig();
        const userToken = await exchangeGithubAuthorizationCode(code, config);
        const githubUser = await fetchGithubUser(userToken);
        const student = await Student.findOne({ _id: decoded.studentId, role: "student" });
        if (!student) return redirectWithStatus("error", "student_not_found");

        const duplicate = await Student.findOne({
            _id: { $ne: student._id },
            role: "student",
            "githubIntegration.username": githubUser.login
        }).select("_id");
        if (duplicate) return redirectWithStatus("error", "github_account_already_linked");

        const installedAccounts = await loadInstalledAccounts(userToken, config);
        const oldRepos = new Map((student.githubIntegration?.repositories || [])
            .map(item => [String(item.githubId), item]));
        const repositories = [];
        for (const installation of installedAccounts) {
            for (const repository of installation.repositories) {
                repositories.push(makeRepoRecord(repository, installation, oldRepos.get(String(repository.id))));
            }
        }

        student.githubIntegration = {
            username: githubUser.login,
            profileUrl: githubUser.html_url,
            avatarUrl: githubUser.avatar_url || "",
            connectedAt: new Date(),
            lastSyncedAt: new Date(),
            repositoryCount: repositories.length,
            installations: installedAccounts.map(item => ({
                installationId: item.installationId,
                accountLogin: item.accountLogin,
                accountType: item.accountType,
                repositoryIds: item.repositoryIds,
                selectedRepositoryCount: item.selectedRepositoryCount
            })),
            repositories
        };
        setGithubSkillSources(student, uniqueSkills(repositories.flatMap(item =>
            (item.analysis?.skillEvidence || []).map(evidence => evidence.skill)
        )));
        await student.save();
        return redirectWithStatus("connected");
    } catch (error) {
        console.error("GitHub App callback error:", error.response?.data || error.message);
        if (error.code === "GITHUB_APP_NOT_INSTALLED") return redirectWithStatus("error", "app_not_installed");
        if (error.code === "GITHUB_APP_NOT_CONFIGURED") return redirectWithStatus("error", "app_not_configured");
        return redirectWithStatus("error", "connection_failed");
    }
};

export const getGithubIntegrationStatus = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" })
            .select("githubIntegration skills githubSkills");
        if (!student?.githubIntegration?.username) {
            return res.status(200).json({
                success: true, connected: false,
                studentSkills: student?.skills || [], githubSkills: student?.githubSkills || []
            });
        }
        const integration = student.githubIntegration;
        const repositories = integration.repositories || [];
        const languageTotals = {};
        for (const repository of repositories) {
            const languages = repository.languages instanceof Map
                ? Object.fromEntries(repository.languages) : repository.languages || {};
            for (const [name, bytes] of Object.entries(languages)) {
                languageTotals[name] = (languageTotals[name] || 0) + Number(bytes || 0);
            }
        }
        return res.status(200).json({
            success: true,
            connected: true,
            studentSkills: student.skills || [],
            githubSkills: student.githubSkills || [],
            account: {
                username: integration.username,
                profileUrl: integration.profileUrl,
                avatarUrl: integration.avatarUrl,
                connectedAt: integration.connectedAt,
                lastSyncedAt: integration.lastSyncedAt,
                repositoryCount: integration.repositoryCount,
                analyzedRepositoryCount: repositories.filter(item => item.analysisStatus === "analyzed").length,
                pendingRepositoryCount: repositories.filter(item =>
                    ["pending", "failed", "insufficient_evidence"].includes(item.analysisStatus)
                ).length,
                installations: (integration.installations || []).map(item => ({
                    accountLogin: item.accountLogin,
                    accountType: item.accountType,
                    selectedRepositoryCount: item.selectedRepositoryCount
                })),
                languages: Object.keys(languageTotals).sort((a, b) => languageTotals[b] - languageTotals[a]).slice(0, 12)
            },
            repositories: repositories.slice(0, 30).map(repository => ({
                githubId: repository.githubId,
                name: repository.name,
                fullName: repository.fullName,
                description: repository.description,
                htmlUrl: repository.htmlUrl,
                primaryLanguage: repository.primaryLanguage,
                languages: repository.languages instanceof Map ? Object.fromEntries(repository.languages) : repository.languages,
                topics: repository.topics,
                stars: repository.stars,
                updatedAt: repository.updatedAt,
                pushedAt: repository.pushedAt,
                isPrivate: repository.isPrivate,
                isFork: repository.isFork,
                installationAccount: repository.installationAccount,
                analysisStatus: repository.analysisStatus || "pending",
                analysisMessage: repository.analysisMessage || "",
                analysis: repository.analysis ? {
                    projectSummary: repository.analysis.projectSummary,
                    problemSolved: repository.analysis.problemSolved,
                    projectCategory: repository.analysis.projectCategory,
                    architectureOverview: repository.analysis.architectureOverview,
                    keyFeatures: repository.analysis.keyFeatures || [],
                    skillEvidence: repository.analysis.skillEvidence || []
                } : null,
                contributionMetrics: repository.contributionMetrics || {},
                sourceFiles: repository.sourceFiles || []
            }))
        });
    } catch (error) {
        console.error("GitHub status error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load GitHub connection status." });
    }
};

export const syncGithubRepositories = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" });
        if (!student?.githubIntegration?.installations?.length) {
            return res.status(400).json({
                success: false,
                message: "Install the Placement-360 GitHub App and select repositories before syncing."
            });
        }
        const config = getGithubAppConfig();
        const result = await syncSelectedRepositories(student, config);
        await student.save();
        scheduleStudentKnowledgeReindex(student._id, "github_repositories_synced");
        const message = result.pendingRepositoryCount > 0
            ? "Repository access refreshed. Deep analysis completed for " + result.analyzedThisBatch +
                " projects in this batch; " + result.pendingRepositoryCount +
                " selected repositories still need analysis. Run another batch to continue."
            : "All " + result.repositoryCount + " selected repositories have been synchronized and analysed.";
        return res.status(200).json({
            success: true, message, ...result,
            studentSkills: student.skills || [], githubSkills: student.githubSkills || []
        });
    } catch (error) {
        console.error("GitHub sync error:", error.response?.data || error.message);
        return res.status(error.code === "GITHUB_APP_NOT_CONFIGURED" ? 503 :
            error.response?.status === 401 ? 401 : 502).json({
            success: false, message: mapGithubError(error)
        });
    }
};

export const disconnectGithubAccount = async (req, res) => {
    try {
        const student = await Student.findOne({ _id: req.user.id, role: "student" });
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });
        student.githubIntegration = undefined;
        setGithubSkillSources(student, []);
        await student.save();
        scheduleStudentKnowledgeReindex(student._id, "github_disconnected");
        return res.status(200).json({
            success: true,
            message: "GitHub disconnected. Repository evidence and GitHub-derived skills were removed; manual and resume skills were preserved.",
            studentSkills: student.skills || [],
            githubSkills: []
        });
    } catch (error) {
        console.error("GitHub disconnect error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to disconnect GitHub right now." });
    }
};
