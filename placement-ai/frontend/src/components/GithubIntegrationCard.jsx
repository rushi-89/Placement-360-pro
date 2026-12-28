import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { RefreshCw, ShieldCheck, GitBranch, GitPullRequest, CircleDot, LockKeyhole, ExternalLink } from "lucide-react";
import "./GithubIntegrationCard.css";
import { IntegrationSkeleton, BadgeSkeleton } from "./SkeletonLoader";

const formatDate = value => value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not available";
const formatNumber = value => Number(value || 0).toLocaleString("en-IN");

function errorMessage(reason) {
    const messages = {
        app_not_configured: "The Placement-360 GitHub App is not configured on the backend yet.",
        app_not_installed: "The GitHub App was not installed for an account you can access. Please install it and select repositories.",
        github_account_already_linked: "This GitHub account is already linked to another Placement-360 student.",
        authorization_cancelled: "GitHub authorization was cancelled.",
        invalid_or_expired_state: "The GitHub installation session expired. Please try again.",
        missing_callback_parameters: "GitHub did not return the required installation details."
    };
    return messages[reason] || "GitHub connection could not be completed. Please try again.";
}

export default function GithubIntegrationCard({ onSkillsUpdated }) {
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [working, setWorking] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadStatus = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        setError("");
        try {
            const data = await apiRequest("/integrations/github/status");
            setStatus(data);
            onSkillsUpdated?.(data);
        } catch (err) {
            setError(err.message || "Unable to load GitHub connection.");
        } finally {
            setLoading(false);
        }
    }, [onSkillsUpdated]);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const result = params.get("github");
        if (result === "connected") setMessage("GitHub account connected. Your selected repositories are ready for analysis.");
        if (result === "error") setError(errorMessage(params.get("reason")));
        if (result) {
            params.delete("github");
            params.delete("reason");
            const query = params.toString();
            window.history.replaceState({}, "", window.location.pathname + (query ? "?" + query : ""));
        }
        loadStatus();
    }, [loadStatus]);

    const connect = async () => {
        setWorking("connect");
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/integrations/github/connect");
            window.location.assign(data.installationUrl);
        } catch (err) {
            setError(err.message || "Unable to start GitHub App installation.");
            setWorking("");
        }
    };

    const sync = async () => {
        setWorking("sync");
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/integrations/github/sync", { method: "POST" });
            setMessage(data.message || "Selected repositories synchronized.");
            await loadStatus({ silent: true });
        } catch (err) {
            setError(err.message || "Unable to analyse selected repositories.");
        } finally {
            setWorking("");
        }
    };

    const disconnect = async () => {
        if (!window.confirm("Disconnect GitHub and remove all repository evidence and GitHub-derived skills from Placement-360?")) return;
        setWorking("disconnect");
        setError("");
        setMessage("");
        const previousStatus = status;
        setStatus({ connected: false });
        try {
            const data = await apiRequest("/integrations/github/disconnect", { method: "DELETE" });
            setMessage(data.message || "GitHub disconnected.");
            onSkillsUpdated?.(data);
            await loadStatus({ silent: true });
        } catch (err) {
            setStatus(previousStatus);
            setError(err.message || "Unable to disconnect GitHub.");
        } finally {
            setWorking("");
        }
    };

    return <section className="github-integration-card">
        <div className="github-integration-heading">
            <div className="github-integration-mark" aria-hidden="true">GH</div>
            <div className="github-integration-title">
                <h2>GitHub skill evidence</h2>
                <p>Analyse your selected projects and contribution activity.</p>
            </div>
            <span className={status?.connected ? "github-status connected" : "github-status"}>
                {loading ? <BadgeSkeleton /> : status?.connected ? "Connected" : "Not connected"}
            </span>
        </div>

        {message && <p className="github-feedback success" role="status">{message}</p>}
        {error && <p className="github-feedback error" role="alert">{error}</p>}

        {loading ? <IntegrationSkeleton /> : !status?.connected ? (
            <div className="github-connect-body">
                <div className="github-permission-note">
                    <ShieldCheck size={20} />
                    <div>
                        <strong>Read-only access · You choose the repositories</strong>
                        <p>GitHub lets you select the personal or organisation account and exact public or private repositories Placement-360 can read.</p>
                    </div>
                </div>
                <p>Placement-360 requests read-only access to repository contents, issues and pull requests. It cannot push code, edit repositories, create issues or change your GitHub account.</p>
                <button type="button" className="github-primary-button" onClick={connect} disabled={Boolean(working)}>
                    {working === "connect" ? "Opening GitHub…" : "Install Placement-360 GitHub App"}
                </button>
                <small>Your GitHub password and long-lived user access token are never stored by Placement-360. You can change selected repositories or revoke access from GitHub settings.</small>
            </div>
        ) : (
            <>
                <div className="github-account-row">
                    {status.account.avatarUrl && <img src={status.account.avatarUrl} alt="" />}
                    <div><strong>@{status.account.username}</strong><a href={status.account.profileUrl} target="_blank" rel="noreferrer">View GitHub profile ↗</a></div>
                    <div className="github-repo-total"><strong>{formatNumber(status.account.repositoryCount)}</strong><small>Selected repositories</small></div>
                </div>
                {status.account.installations?.length > 0 && <div className="github-installation-list">
                    {status.account.installations.map(item => <span key={item.accountLogin}>
                        <LockKeyhole size={13} /> {item.accountLogin} · {item.accountType || "Account"} · {formatNumber(item.selectedRepositoryCount)} repositories
                    </span>)}
                </div>}
                <div className="github-summary-grid">
                    <div><span>Last synchronized</span><strong>{formatDate(status.account.lastSyncedAt)}</strong></div>
                    <div><span>Deeply analysed projects</span><strong>{formatNumber(status.account.analyzedRepositoryCount)} / {formatNumber(status.account.repositoryCount)}</strong></div>
                </div>
                <div className="github-manage-access-row">
                    <span>Changed the selected repositories in GitHub?</span>
                    <a href="https://github.com/settings/installations" target="_blank" rel="noreferrer">
                        Manage repository access <ExternalLink size={12} />
                    </a>
                </div>
                {status.account.languages?.length > 0 && <div className="github-languages"><span>Languages detected in selected repositories</span><div>{status.account.languages.map(language => <span key={language}>{language}</span>)}</div></div>}
                <div className="github-repository-list">
                    <div className="github-repository-list-heading"><strong>Selected repositories</strong><small>Showing up to 30</small></div>
                    {status.repositories?.length ? status.repositories.map(repository => <article key={repository.fullName} className="github-repository-item">
                        <div className="github-repository-main">
                            <div className="github-repository-name">
                                <a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName} <ExternalLink size={12} /></a>
                                {repository.isPrivate && <span className="github-private-label"><LockKeyhole size={11} /> Private</span>}
                            </div>
                            <p>{repository.description || "No repository description provided."}</p>
                            <small>{repository.primaryLanguage || "Language not detected"}{repository.isFork ? " · Fork" : ""}{repository.installationAccount ? " · " + repository.installationAccount : ""}</small>
                            {repository.analysis?.projectSummary && <p className="github-project-summary">{repository.analysis.projectSummary}</p>}
                            {repository.analysis?.keyFeatures?.length > 0 && <div className="github-evidence-features">
                                {repository.analysis.keyFeatures.slice(0, 4).map((feature, index) => <span key={index}>{feature}</span>)}
                            </div>}
                            {repository.analysis?.skillEvidence?.length > 0 && <div className="github-evidence-skills">
                                {repository.analysis.skillEvidence.slice(0, 12).map(item => <span key={item.skill} title={item.evidence}>{item.skill}</span>)}
                            </div>}
                            {repository.contributionMetrics && <div className="github-contribution-metrics">
                                <span><GitBranch size={12} /> {formatNumber(repository.contributionMetrics.commitsObserved)} commits observed{repository.contributionMetrics.commitsSampleTruncated ? "+" : ""}</span>
                                <span><GitPullRequest size={12} /> {formatNumber(repository.contributionMetrics.pullRequestsMergedObserved)} PRs merged observed</span>
                                <span><CircleDot size={12} /> {formatNumber(repository.contributionMetrics.issuesOpenedObserved)} issues opened observed</span>
                            </div>}
                            {repository.sourceFiles?.length > 0 && <small className="github-source-files">Evidence files: {repository.sourceFiles.slice(0, 5).join(", ")}</small>}
                            {repository.analysisStatus === "failed" && repository.analysisMessage && <small className="github-analysis-warning">{repository.analysisMessage}</small>}
                        </div>
                        <span className={"github-repo-analysis-status " + (repository.analysisStatus === "analyzed" ? "complete" : "")}>
                            {repository.analysisStatus === "analyzed" ? "Analysed" :
                                repository.analysisStatus === "insufficient_evidence" ? "Limited evidence" :
                                repository.analysisStatus === "failed" ? "Retry needed" : "Pending"}
                        </span>
                    </article>) : <p className="github-empty">No repositories were selected in the GitHub App installation.</p>}
                </div>
                {status.account.pendingRepositoryCount > 0 && <p className="github-batch-note">Deep analysis runs in batches of up to 10 projects to keep API and AI processing manageable. {formatNumber(status.account.pendingRepositoryCount)} repositories remain.</p>}
                <div className="github-actions">
                    <button type="button" className="github-primary-button" onClick={sync} disabled={Boolean(working)}>
                        <RefreshCw size={15} className={working === "sync" ? "github-spin" : ""} />
                        {working === "sync" ? "Syncing & analysing…" : status.account.pendingRepositoryCount === 0 ? "Refresh selected repositories" : "Analyse next repository batch"}
                    </button>
                    <button type="button" className="github-secondary-button" onClick={disconnect} disabled={Boolean(working)}>
                        {working === "disconnect" ? "Disconnecting…" : "Disconnect"}
                    </button>
                </div>
            </>
        )}
    </section>;
}
