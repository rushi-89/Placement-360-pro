import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import GithubIntegrationCard from "../components/GithubIntegrationCard";
import "./Skills.css";
import { IntegrationSkeleton, BadgeSkeleton } from "../components/SkeletonLoader";

const formatDate = value => value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not linked";

function CodolioCard() {
    const [account, setAccount] = useState(null);
    const [profileUrl, setProfileUrl] = useState("");
    const [loading, setLoading] = useState(true);
    const [working, setWorking] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await apiRequest("/integrations/codolio/status");
            setAccount(data.connected ? data.account : null);
            if (data.connected) setProfileUrl(data.account.profileUrl);
        } catch (err) {
            setError(err.message || "Unable to load Codolio profile.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const save = async event => {
        event.preventDefault();
        setWorking(true);
        setError("");
        setMessage("Codolio profile link saved.");
        const username = profileUrl.replace(/\/+$/, "").split("/").pop();
        setAccount({ username, profileUrl, connectedAt: new Date().toISOString() });
        try {
            const data = await apiRequest("/integrations/codolio/profile", {
                method: "PUT",
                body: JSON.stringify({ profileUrl })
            });
            setAccount(data.account);
            setProfileUrl(data.account.profileUrl);
            setMessage(data.message || "Codolio profile link saved.");
        } catch (err) {
            setAccount(null);
            setMessage("");
            setError(err.message || "Unable to save Codolio profile.");
        } finally {
            setWorking(false);
        }
    };

    const disconnect = async () => {
        if (!window.confirm("Remove this Codolio profile link from Placement 360?")) return;
        setWorking(true);
        setError("");
        const previousAccount = account;
        const previousUrl = profileUrl;
        setAccount(null);
        setProfileUrl("");
        setMessage("Codolio profile link removed.");
        try {
            await apiRequest("/integrations/codolio/profile", { method: "DELETE" });
        } catch (err) {
            setAccount(previousAccount);
            setProfileUrl(previousUrl);
            setMessage("");
            setError(err.message || "Unable to remove Codolio profile.");
        } finally {
            setWorking(false);
        }
    };

    return <section className="p360-skill-platform-card">
        <header className="p360-skill-platform-heading">
            <div className="p360-skill-platform-logo codolio-logo">C</div>
            <div>
                <h2>Codolio</h2>
                <p>One public portfolio for coding practice across multiple platforms</p>
            </div>
            <span className={account ? "p360-skill-connected" : "p360-skill-disconnected"}>
                {loading ? <BadgeSkeleton /> : account ? "Profile added" : "Not added"}
            </span>
        </header>

        {error && <p className="p360-skill-error" role="alert">{error}</p>}
        {message && <p className="p360-skill-success" role="status">{message}</p>}

        {loading ? <IntegrationSkeleton /> : !account ? (
            <form className="p360-skill-connect-form" onSubmit={save}>
                <label htmlFor="codolio-profile-url">Your public Codolio profile URL</label>
                <div>
                    <input
                        id="codolio-profile-url"
                        type="url"
                        value={profileUrl}
                        onChange={event => setProfileUrl(event.target.value)}
                        placeholder="https://codolio.com/profile/your-username"
                        required
                    />
                    <button disabled={working || !profileUrl.trim()}>
                        {working ? "Saving…" : "Add Codolio profile"}
                    </button>
                </div>
                <small>
                    Make sure your Codolio profile is public. We save the link to your student account; no Codolio password or private session token is requested.
                </small>
            </form>
        ) : <>
            <div className="p360-skill-account-line">
                <strong>@{account.username}</strong>
                <a href={account.profileUrl} target="_blank" rel="noreferrer">Open Codolio portfolio ↗</a>
            </div>
            <div className="p360-codolio-profile-preview">
                <div className="p360-codolio-preview-icon">C</div>
                <div>
                    <strong>Your coding portfolio is linked</strong>
                    <p>View the live Codolio page for the latest aggregated problem-solving stats, contest ratings and development projects.</p>
                    <a href={account.profileUrl} target="_blank" rel="noreferrer">View full portfolio ↗</a>
                </div>
            </div>
            <p className="p360-skill-sync-date">
                Profile link added: {formatDate(account.connectedAt)}. Statistics remain on Codolio and are shown there live; Placement 360 does not currently import or calculate Codolio metrics.
            </p>
            <div className="p360-skill-platform-actions">
                <a className="p360-skill-action-link" href={account.profileUrl} target="_blank" rel="noreferrer">Open profile</a>
                <button className="secondary" onClick={disconnect} disabled={working}>
                    {working ? "Removing…" : "Remove profile"}
                </button>
            </div>
        </>}
    </section>;
}

function Skills() {
    return <div className="p360-skills-layout">
        <StudentSidebar />
        <main className="p360-skills-main">
            <header className="p360-skills-header">
                <p className="p360-skills-eyebrow">YOUR PRACTICAL SKILL PORTFOLIO</p>
                <h1>Skills & Platform Activity</h1>
                <p>Bring your coding practice and development work together. Add your Codolio portfolio and connect GitHub to showcase your technical work.</p>
            </header>
            <section className="p360-skills-overview">
                <div><span>Platform coverage</span><strong>Multi-platform</strong><small>One Codolio profile for supported coding platforms</small></div>
                <div><span>Account security</span><strong>Student-owned</strong><small>Only public profile links are stored</small></div>
                <div><span>Data quality</span><strong>Source-based</strong><small>Stats remain attributed to their original platforms</small></div>
            </section>
            <div className="p360-skills-section-heading">
                <div><h2>Your platforms</h2><p>Add your Codolio portfolio and GitHub account.</p></div>
            </div>
            <div className="p360-skills-platform-list">
                <CodolioCard />
                <GithubIntegrationCard />
            </div>
            <section className="p360-skills-coming">
                <h2>More engineering skill platforms</h2>
                <p>Branch-specific tools such as MATLAB, Simulink, CAD and electronics platforms can be added in a later phase, based on the student's department and the availability of reliable profile data.</p>
            </section>
        </main>
    </div>;
}

export default Skills;
