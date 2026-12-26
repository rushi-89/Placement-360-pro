import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { getDepartmentDisplayName } from "../constants/departments";
import "./StudentPlacementDrives.css";
import { ContentSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/ui/EmptyState";

export default function StudentPlacementDrives() {
    const navigate = useNavigate();
    const [drives, setDrives] = useState([]);
    const [student, setStudent] = useState({});
    const [loading, setLoading] = useState(true);
    const [applying, setApplying] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadDrives = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await apiRequest("/placement/student/drives");
            setDrives(data.drives || []);
            setStudent(data.student || {});
        } catch (err) {
            setError(err.message || "Unable to load placement drives.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadDrives(); }, [loadDrives]);

    const apply = async drive => {
        const previousDrives = drives;
        setApplying(drive._id);
        setError("");
        setMessage("");
        setDrives(current => current.map(item =>
            item._id === drive._id
                ? { ...item, application: { status: "submitted", optimistic: true } }
                : item
        ));
        setMessage("Application submitted. Confirming with the server…");
        try {
            const data = await apiRequest(`/placement/student/drives/${drive._id}/apply`, {
                method: "POST",
                body: JSON.stringify({})
            });
            setMessage(data.notice ? `${data.message} ${data.notice}` : data.message);
            await loadDrives();
        } catch (err) {
            setDrives(previousDrives);
            setMessage("");
            setError(`${err.message || "Unable to apply."} Your application state was reverted.`);
        } finally {
            setApplying("");
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    return <div className="student-drives-layout">
        <aside className="student-drives-sidebar">
            <Link to="/dashboard" className="student-drives-brand">Placement <span>360</span></Link>
            <small>STUDENT PORTAL</small>
            <nav>
                <Link to="/dashboard">⌂ Dashboard</Link>
                <Link to="/student-profile">◎ My Profile</Link>
                <Link to="/ai-interview">✧ AI Mock Interview</Link>
                <Link className="active" to="/student-placement-drives">▤ Placement Drives</Link>
                <Link to="/interview-history">◷ Interview History</Link>
            </nav>
            <button onClick={logout}>↪ Log out</button>
        </aside>
        <main className="student-drives-main">
            <header className="student-drives-header">
                <div><span>CAREER OPPORTUNITIES</span><h1>Placement drives</h1><p>Explore company openings and apply to opportunities matching your profile.</p></div>
                <div className="student-drive-count"><strong>{drives.length}</strong><small>Open drives</small></div>
            </header>
            <section className="student-drive-profile">
                <div><b>Your profile</b><p>{student.branch ? getDepartmentDisplayName(student.branch) : "Branch not set"} · Batch {student.graduationYear || "Not set"}</p></div>
                <div className="student-drive-skills"><small>Skills</small><span>{student.skills?.length ? student.skills.join(" · ") : "Add skills in My Profile to improve eligibility matching."}</span></div>
            </section>
            {message && <div className="student-drive-alert success">{message}</div>}
            {error && <div className="student-drive-alert error">{error}</div>}
            {loading ? <ContentSkeleton /> : drives.length === 0 ? <EmptyState icon="▤" title="No open placement drives right now" description="There are no active opportunities available at the moment. Check back later when the placement office publishes new drives." className="student-drive-empty" /> :
                <section className="student-drive-grid">
                    {drives.map(drive => <article className="student-drive-card" key={drive._id}>
                        <div className="student-drive-card-head"><div className="student-company-logo">{drive.companyName?.charAt(0)?.toUpperCase() || "C"}</div><div><h2>{drive.companyName}</h2><p>{drive.jobRole}{drive.location ? ` · ${drive.location}` : ""}</p></div><span className="student-open-tag">OPEN</span></div>
                        {drive.jobDescription && <p className="student-drive-description">{drive.jobDescription}</p>}
                        <div className="student-drive-facts"><div><small>PACKAGE</small><b>{drive.packageLPA != null ? `₹${drive.packageLPA} LPA` : "Not specified"}</b></div><div><small>APPLY BY</small><b>{new Date(drive.applicationDeadline).toLocaleDateString("en-IN")}</b></div><div><small>DRIVE DATE</small><b>{drive.driveDate ? new Date(drive.driveDate).toLocaleDateString("en-IN") : "To be announced"}</b></div></div>
                        <div className="student-drive-eligibility"><b>{drive.eligibility?.eligible ? "✓ Profile matches listed criteria" : "Eligibility check"}</b>{drive.eligibility?.reasons?.length ? <ul>{drive.eligibility.reasons.map((reason,index)=><li key={index}>{reason}</li>)}</ul> : <p>Branch, batch and required skills match this drive.</p>}</div>
                        {drive.eligibleBranches?.length > 0 && <p className="student-drive-tags"><b>Branches:</b> {drive.eligibleBranches.map(getDepartmentDisplayName).join(", ")}</p>}
                        {drive.requiredSkills?.length > 0 && <p className="student-drive-tags"><b>Required skills:</b> {drive.requiredSkills.join(", ")}</p>}
                        {drive.application ? <button className="student-applied-btn" disabled>✓ Applied · {drive.application.status}</button> : <button className="student-apply-btn" disabled={!drive.eligibility?.eligible || applying === drive._id} onClick={() => apply(drive)}>{applying === drive._id ? "Submitting…" : drive.eligibility?.eligible ? "Apply now →" : "Not eligible"}</button>}
                    </article>)}
                </section>}
            <footer>Placement360 · Student Portal <span>Find your next opportunity.</span></footer>
        </main>
    </div>;
}
