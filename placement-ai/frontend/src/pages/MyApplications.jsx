import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import EmptyState from "../components/ui/EmptyState";
import "./StudentPlacementDrives.css";
import "./MyApplications.css";

const STATUS_LABELS = {
    applied: "Applied",
    shortlisted: "Shortlisted",
    rejected: "Not selected",
    selected: "Selected"
};
const statusLabel = status => STATUS_LABELS[status] || "Applied";

const formatDate = value => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

export default function MyApplications() {
    const [applications, setApplications] = useState([]);
    const [filter, setFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadApplications = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await apiRequest("/placement/student/applications");
            setApplications(data.applications || []);
        } catch (err) {
            setError(err.message || "Unable to load your applications.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadApplications(); }, [loadApplications]);

    const counts = useMemo(() => ({
        total: applications.length,
        applied: applications.filter(item => item.status === "applied").length,
        shortlisted: applications.filter(item => item.status === "shortlisted").length,
        selected: applications.filter(item => item.status === "selected").length
    }), [applications]);

    const visibleApplications = filter === "all"
        ? applications
        : applications.filter(application => application.status === filter);

    return <div className="student-drives-layout my-applications-layout">
        <StudentSidebar />
        <main className="student-drives-main my-applications-main">
            <header className="student-drives-header my-applications-header">
                <div><span>PLACEMENT JOURNEY</span><h1>My Applications</h1><p>Track every placement application and review updates shared by the placement office.</p></div>
                <Link to="/student-placement-drives" className="my-applications-browse">Explore drives <span aria-hidden="true">→</span></Link>
            </header>

            {error && <div className="student-drive-alert error my-applications-alert" role="alert">{error}<button type="button" onClick={loadApplications}>Try again</button></div>}

            <section className="my-applications-stats" aria-label="Application summary">
                <article><span>Total applications</span><strong>{loading ? "—" : counts.total}</strong></article>
                <article><span>Awaiting decision</span><strong>{loading ? "—" : counts.applied}</strong></article>
                <article><span>Shortlisted</span><strong>{loading ? "—" : counts.shortlisted}</strong></article>
                <article><span>Selected</span><strong>{loading ? "—" : counts.selected}</strong></article>
            </section>

            <section className="my-applications-list-section">
                <div className="my-applications-list-heading">
                    <div><span>APPLICATION RECORDS</span><h2>Application history</h2></div>
                    <label>Filter
                        <select value={filter} onChange={event => setFilter(event.target.value)}>
                            <option value="all">All statuses</option>
                            <option value="applied">Applied</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="rejected">Not selected</option>
                            <option value="selected">Selected</option>
                        </select>
                    </label>
                </div>

                {loading ? <div className="my-applications-loading" aria-live="polite">Loading your applications…</div> :
                    visibleApplications.length === 0 ? (
                        <EmptyState
                            icon="▤"
                            title={applications.length ? "No applications in this status" : "No applications yet"}
                            description={applications.length ? "Choose another status filter to see the rest of your applications." : "When you apply to an eligible placement drive, its status and future updates will appear here."}
                        />
                    ) : (
                        <div className="my-applications-list">
                            {visibleApplications.map(application => {
                                const drive = application.driveId || {};
                                const history = Array.isArray(application.statusHistory) ? application.statusHistory : [];
                                return <article className="my-application-card" key={application._id}>
                                    <div className="my-application-card-header">
                                        <div className="my-application-company-mark">{(drive.companyName || "P").charAt(0).toUpperCase()}</div>
                                        <div className="my-application-company">
                                            <h3>{drive.companyName || "Placement opportunity"}</h3>
                                            <p>{drive.jobRole || "Role details unavailable"}{drive.location ? ` · ${drive.location}` : ""}</p>
                                        </div>
                                        <span className={`my-application-status status-${application.status}`}>{statusLabel(application.status)}</span>
                                    </div>
                                    <div className="my-application-facts">
                                        <span><small>APPLIED ON</small><b>{formatDate(application.appliedAt)}</b></span>
                                        <span><small>PACKAGE</small><b>{drive.packageLPA != null ? `₹${drive.packageLPA} LPA` : "Not specified"}</b></span>
                                        <span><small>DRIVE STATUS</small><b>{drive.status || "Unavailable"}</b></span>
                                        <span><small>APPLICATION DEADLINE</small><b>{drive.applicationDeadline ? new Date(drive.applicationDeadline).toLocaleDateString("en-IN") : "—"}</b></span>
                                    </div>
                                    <section className="my-application-timeline">
                                        <h4>Status updates</h4>
                                        {history.length ? <ol>
                                            {history.map((entry, index) => <li key={`${application._id}-${index}`}>
                                                <span className={`my-application-timeline-dot status-${entry.status}`} />
                                                <div><div className="my-application-timeline-top"><b>{statusLabel(entry.status)}</b><time>{formatDate(entry.changedAt)}</time></div>
                                                    {entry.note && <p>{entry.note}</p>}
                                                    {entry.changedBy?.name && <small>Updated by {entry.changedBy.name}</small>}
                                                </div>
                                            </li>)}
                                        </ol> : <p className="my-application-no-history">No additional status updates have been shared yet.</p>}
                                    </section>
                                </article>;
                            })}
                        </div>
                    )
                }
            </section>
            <footer className="student-drives-main my-applications-footer">Placement360 · Student Portal <span>Your application journey, in one place.</span></footer>
        </main>
    </div>;
}
