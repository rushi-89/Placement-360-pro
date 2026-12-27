import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import "./PlacementDrives.css";
import { DEPARTMENTS, getDepartmentDisplayName } from "../constants/departments";
import { ContentSkeleton } from "../components/SkeletonLoader";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import EmptyState from "../components/ui/EmptyState";

const initialForm = {
    companyName: "", jobRole: "", jobDescription: "", location: "",
    packageLPA: "", eligibleBranches: [], graduationYears: "",
    minimumCGPA: "", requiredSkills: "", applicationDeadline: "",
    driveDate: "", status: "draft"
};

const splitValues = value => value.split(",").map(item => item.trim()).filter(Boolean);

export default function PlacementDrives() {
    const [drives, setDrives] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [filter, setFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [retryingDriveId, setRetryingDriveId] = useState("");
    const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);

    const loadDrives = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const query = filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;
            const data = await apiRequest(`/placement/drives${query}`);
            setDrives(data.drives || []);
        } catch (err) {
            setError(err.message || "Unable to load placement drives.");
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => { loadDrives(); }, [loadDrives]);

    const updateField = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

    const handleCreate = async event => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const payload = {
                ...form,
                packageLPA: form.packageLPA === "" ? null : Number(form.packageLPA),
                minimumCGPA: form.minimumCGPA === "" ? null : Number(form.minimumCGPA),
                eligibleBranches: form.eligibleBranches,
                graduationYears: splitValues(form.graduationYears).map(Number),
                requiredSkills: splitValues(form.requiredSkills)
            };
            await apiRequest("/placement/drives", { method: "POST", body: JSON.stringify(payload) });
            setForm(initialForm);
            setMessage("Placement drive created successfully.");
            await loadDrives();
        } catch (err) {
            setError(err.message || "Unable to create placement drive.");
        } finally {
            setSaving(false);
        }
    };

    const retryAnnouncement = async drive => {
        setError("");
        setMessage("");
        setRetryingDriveId(drive._id);
        try {
            const result = await apiRequest(`/placement/drives/${drive._id}/announce`, { method: "POST" });
            setMessage(result.message || `${drive.companyName} announcement retry queued.`);
        } catch (err) {
            setError(err.message || "Unable to queue announcement retry.");
        } finally {
            setRetryingDriveId("");
        }
    };

    const changeStatus = async (drive, status) => {
        setError("");
        setMessage("");
        const previousDrives = drives;
        setDrives(current => current.map(item =>
            item._id === drive._id ? { ...item, status } : item
        ));
        setMessage(`${drive.companyName} status updated. Saving…`);
        try {
            await apiRequest(`/placement/drives/${drive._id}`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            setMessage(`${drive.companyName} drive updated to ${status}.`);
            await loadDrives();
        } catch (err) {
            setDrives(previousDrives);
            setMessage("");
            setError(`${err.message || "Unable to update drive."} Your change was reverted.`);
        }
    };


    return (
        <div className="placement-dashboard drives-page">
            <PlacementOfficerNav />


            <main className="drives-content">
                <section className="drives-hero">
                    <div>
                        <span className="drives-eyebrow">PLACEMENT OPERATIONS</span>
                        <h1>Placement drives</h1>
                        <p>Create company opportunities, define eligibility, and manage each drive from one place.</p>
                    </div>
                    <div className="drives-total"><strong>{drives.length}</strong><span>{filter === "all" ? "Total drives" : `${filter} drives`}</span></div>
                </section>

                {message && <div className="drive-alert success" role="status">{message}</div>}
                {error && <div className="drive-alert error" role="alert">{error}</div>}

                <section className="drive-panel">
                    <div className="drive-panel-heading">
                        <div><span className="drives-eyebrow">NEW OPPORTUNITY</span><h2>Create a placement drive</h2></div>
                        <span className="drive-required">* Required fields</span>
                    </div>
                    <form className="drive-form" onSubmit={handleCreate}>
                        <label>Company name *<input name="companyName" value={form.companyName} onChange={updateField} placeholder="e.g. Google" required /></label>
                        <label>Job role *<input name="jobRole" value={form.jobRole} onChange={updateField} placeholder="e.g. Software Engineer" required /></label>
                        <label>Location<input name="location" value={form.location} onChange={updateField} placeholder="e.g. Bengaluru / Remote" /></label>
                        <label>Package (LPA)<input name="packageLPA" type="number" min="0" step="0.1" value={form.packageLPA} onChange={updateField} placeholder="e.g. 8" /></label>
                        <label>Minimum CGPA<input name="minimumCGPA" type="number" min="0" max="10" step="0.1" value={form.minimumCGPA} onChange={updateField} placeholder="e.g. 7" /></label>
                        <label>Application deadline *<input name="applicationDeadline" type="date" value={form.applicationDeadline} onChange={updateField} min={new Date().toISOString().slice(0, 10)} required /></label>
                        <label>Drive date<input name="driveDate" type="date" value={form.driveDate} onChange={updateField} /></label>
                        <label>Initial status<select name="status" value={form.status} onChange={updateField}><option value="draft">Draft</option><option value="open">Open</option></select></label>
                        <div className="drive-wide drive-branch-field">
                            <span className="drive-field-label">Eligible branches</span>
                            <button type="button" className="drive-branch-trigger" aria-expanded={branchDropdownOpen} aria-controls="eligible-branch-options" onClick={() => setBranchDropdownOpen(open => !open)}>
                                {form.eligibleBranches.length ? `${form.eligibleBranches.length} branches selected` : "Select eligible branches"}
                                <span aria-hidden="true">{branchDropdownOpen ? "▴" : "▾"}</span>
                            </button>
                            {branchDropdownOpen && <div className="drive-branch-options" id="eligible-branch-options">
                                {DEPARTMENTS.map(branch => <label className="drive-branch-option" key={branch}>
                                    <input type="checkbox" checked={form.eligibleBranches.includes(branch)} onChange={() => setForm(current => ({
                                        ...current,
                                        eligibleBranches: current.eligibleBranches.includes(branch)
                                            ? current.eligibleBranches.filter(item => item !== branch)
                                            : [...current.eligibleBranches, branch]
                                    }))} />
                                    <span>{getDepartmentDisplayName(branch)}</span>
                                </label>)}
                                <div className="drive-branch-actions">
                                    <button type="button" className="drive-secondary" onClick={() => setForm(current => ({ ...current, eligibleBranches: [] }))}>Clear selection</button>
                                    <button type="button" className="drive-primary" onClick={() => setBranchDropdownOpen(false)}>Done</button>
                                </div>
                            </div>}
                            <small className="drive-branch-help">Select only the branches eligible for this placement drive. Branch names are saved using the system's canonical values.</small>
                        </div>
                        <label className="drive-wide">Eligible graduation years<input name="graduationYears" value={form.graduationYears} onChange={updateField} placeholder="2027, 2028 (comma separated)" /></label>
                        <label className="drive-wide">Required skills<input name="requiredSkills" value={form.requiredSkills} onChange={updateField} placeholder="JavaScript, React, SQL (comma separated)" /></label>
                        <label className="drive-wide">Job description<textarea name="jobDescription" rows="3" value={form.jobDescription} onChange={updateField} placeholder="Describe responsibilities and selection process..." /></label>
                        <div className="drive-form-actions"><button type="reset" className="drive-secondary" onClick={() => setForm(initialForm)}>Clear form</button><button type="submit" className="drive-primary" disabled={saving}>{saving ? "Creating..." : "Create drive"} <span>→</span></button></div>
                    </form>
                </section>

                <section className="drive-panel drive-list-panel">
                    <div className="drive-panel-heading">
                        <div><span className="drives-eyebrow">COMPANY OPPORTUNITIES</span><h2>Manage drives</h2></div>
                        <select className="drive-filter" value={filter} onChange={event => setFilter(event.target.value)} aria-label="Filter drives by status">
                            <option value="all">All statuses</option><option value="draft">Draft</option><option value="open">Open</option><option value="closed">Closed</option><option value="completed">Completed</option>
                        </select>
                    </div>
                    {loading ? <ContentSkeleton /> : drives.length === 0 ? (
                        <EmptyState icon="▤" title={filter === "all" ? "No placement drives yet" : `No ${filter} drives found`} description={filter === "all" ? "Create your first placement drive using the form above. Published opportunities will appear here." : "There are no drives in this status. Try another status filter or create a new drive."} />
                    ) : (
                        <div className="drive-cards">
                            {drives.map(drive => (
                                <article className="drive-card" key={drive._id}>
                                    <div className="drive-card-top">
                                        <div className="drive-company-mark">{(drive.companyName || "C").charAt(0).toUpperCase()}</div>
                                        <div className="drive-company-info"><h3>{drive.companyName}</h3><p>{drive.jobRole}{drive.location ? ` · ${drive.location}` : ""}</p></div>
                                        <span className={`drive-status status-${drive.status}`}>{drive.status}</span>
                                    </div>
                                    <div className="drive-meta">
                                        <span><small>PACKAGE</small><strong>{drive.packageLPA != null ? `₹${drive.packageLPA} LPA` : "Not specified"}</strong></span>
                                        <span><small>DEADLINE</small><strong>{drive.applicationDeadline ? new Date(drive.applicationDeadline).toLocaleDateString("en-IN") : "—"}</strong></span>
                                        <span><small>MIN. CGPA</small><strong>{drive.minimumCGPA ?? "Not specified"}</strong></span>
                                    </div>
                                    {drive.eligibleBranches?.length > 0 && <p className="drive-detail"><b>Branches:</b> {drive.eligibleBranches.map(getDepartmentDisplayName).join(", ")}</p>}
                                    {drive.requiredSkills?.length > 0 && <p className="drive-detail"><b>Skills:</b> {drive.requiredSkills.join(", ")}</p>}
                                    <div className="drive-card-actions">
                                        <label>Update status<select value={drive.status} onChange={event => changeStatus(drive, event.target.value)}><option value="draft">Draft</option><option value="open">Open</option><option value="closed">Closed</option><option value="completed">Completed</option></select></label>
                                        <span>{drive.graduationYears?.length ? `Batch: ${drive.graduationYears.join(", ")}` : "All graduation years"}</span>
                                        <button type="button" className="drive-primary" style={{ display: "inline-flex", visibility: "visible", opacity: 1, marginTop: "10px" }} onClick={() => retryAnnouncement(drive)} disabled={drive.status !== "open" || retryingDriveId === drive._id}>{retryingDriveId === drive._id ? "Queueing…" : drive.status === "open" ? "Retry announcement" : "Open drive to retry announcement"}</button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
                <footer className="drives-footer">Placement360 · Officer Portal <span>Connecting students with opportunities.</span></footer>
            </main>
        </div>
    );
}
