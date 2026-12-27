import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import "./GithubIntegrationCard.css";
import { IntegrationSkeleton, BadgeSkeleton } from "./SkeletonLoader";

const formatDate = value => value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not available";

export default function GithubIntegrationCard() {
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
        } catch (err) {
            setError(err.message || "Unable to load GitHub connection.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const result = params.get("github");
        if (result === "connected") setMessage("GitHub account connected and repository metadata synchronized.");
        if (result === "error") setError(params.get("reason") === "oauth_not_configured"
            ? "GitHub OAuth is not configured on the backend yet."
            : "GitHub connection could not be completed. Please try again.");
        if (result) {
            params.delete("github");
            params.delete("reason");
            const query = params.toString();
            window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
        }
        loadStatus();
    }, [loadStatus]);

    const connect = async () => {
        setWorking("connect");
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/integrations/github/connect");
            window.location.assign(data.authorizationUrl);
        } catch (err) {
            setError(err.message || "Unable to start GitHub authorization.");
            setWorking("");
        }
    };

    const sync = async () => {
        setWorking("sync");
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/integrations/github/sync", { method: "POST" });
            setMessage(data.message || "Repositories synchronized.");
            await loadStatus({ silent: true });
        } catch (err) {
            setError(err.message || "Unable to synchronize repositories.");
        } finally {
            setWorking("");
        }
    };

    const disconnect = async () => {
        if (!window.confirm("Disconnect GitHub and delete the repository data imported into Placement 360?")) return;
        setWorking("disconnect");
        setError("");
        setMessage("");
        const previousStatus = status;
        setStatus({ connected: false });
        try {
            const data = await apiRequest("/integrations/github/disconnect", { method: "DELETE" });
            setMessage(data.message || "GitHub disconnected.");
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
                <p>Connect repositories to build an evidence-backed technical profile.</p>
            </div>
            <span className={status?.connected ? "github-status connected" : "github-status"}>
                {loading ? <BadgeSkeleton /> : status?.connected ? "Connected" : "Not connected"}
            </span>
        </div>

        {message && <p className="github-feedback success" role="status">{message}</p>}
        {error && <p className="github-feedback error" role="alert">{error}</p>}

        {loading ? <IntegrationSkeleton /> : !status?.connected ? (
            <div className="github-connect-body">
                <p>Authorize Placement 360 to read your public GitHub profile and repositories. Your GitHub password is never shared with Placement 360.</p>
                <button type="button" className="github-primary-button" onClick={connect} disabled={Boolean(working)}>
                    {working === "connect" ? "Opening GitHub…" : "Connect GitHub"}
                </button>
                <small>Initial integration reads public repositories only. Private repository access is not requested.</small>
            </div>
        ) : (
            <>
                <div className="github-account-row">
                    {status.account.avatarUrl && <img src={status.account.avatarUrl} alt="" />}
                    <div><strong>@{status.account.username}</strong><a href={status.account.profileUrl} target="_blank" rel="noreferrer">View GitHub profile ↗</a></div>
                    <div className="github-repo-total"><strong>{status.account.repositoryCount}</strong><small>Repositories</small></div>
                </div>
                <div className="github-summary-grid">
                    <div><span>Last synchronized</span><strong>{formatDate(status.account.lastSyncedAt)}</strong></div>
                    <div><span>Inspected repositories</span><strong>{status.account.inspectedRepositoryCount} / {status.account.repositoryCount}</strong></div>
                </div>
                {status.account.languages?.length > 0 && <div className="github-languages"><span>Languages detected</span><div>{status.account.languages.map(language => <span key={language}>{language}</span>)}</div></div>}
                <div className="github-repository-list">
                    <div className="github-repository-list-heading"><strong>Recently updated repositories</strong><small>Showing up to 12</small></div>
                    {status.repositories?.length ? status.repositories.map(repository => <article key={repository.fullName} className="github-repository-item">
                        <div><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.name} ↗</a><p>{repository.description || "No repository description provided."}</p><small>{repository.primaryLanguage || "Language not detected"}{repository.isFork ? " · Fork" : ""}{repository.isPrivate ? " · Private" : " · Public"}</small></div>
                        <span>{repository.inspected ? "Inspected" : "Metadata"}</span>
                    </article>) : <p className="github-empty">No repositories were returned by GitHub.</p>}
                </div>
                <div className="github-actions">
                    <button type="button" className="github-primary-button" onClick={sync} disabled={Boolean(working)}>
                        {working === "sync" ? "Syncing…" : "Sync repositories"}
                    </button>
                    <button type="button" className="github-secondary-button" onClick={disconnect} disabled={Boolean(working)}>
                        {working === "disconnect" ? "Disconnecting…" : "Disconnect"}
                    </button>
                </div>
            </>
        )}
    </section>;
}
