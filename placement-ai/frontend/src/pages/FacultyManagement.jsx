import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import { DEPARTMENTS, normalizeDepartmentList, getDepartmentDisplayName } from "../constants/departments";
import "./FacultyManagement.css";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import EmptyState from "../components/ui/EmptyState";
import { FacultyManagementSkeleton } from "../components/SkeletonLoader";

const EMPTY_FORM = { name: "", email: "", branches: [] };

export default function FacultyManagement() {
    const [faculty, setFaculty] = useState([]);
    const [form, setForm] = useState(EMPTY_FORM);
    const [selectedDepartment, setSelectedDepartment] = useState("");
    const [editingId, setEditingId] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [createdInvitation, setCreatedInvitation] = useState(null);
    const [linkCopied, setLinkCopied] = useState(false);

    const loadFaculty = async () => {
        try {
            const data = await apiRequest("/placement/faculty");
            setFaculty((data.faculty || []).map(person => ({
                ...person,
                branches: normalizeDepartmentList(person.branches?.length ? person.branches : (person.branch ? [person.branch] : []))
            })));
        } catch (err) {
            setError(err.message || "Could not load faculty list.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadFaculty(); }, []);

    const resetForm = () => {
        setForm(EMPTY_FORM);
        setSelectedDepartment("");
        setEditingId("");
    };

    const addDepartment = (department) => {
        if (!department) return;
        setForm(current => ({
            ...current,
            branches: current.branches.includes(department)
                ? current.branches
                : [...current.branches, department]
        }));
        setSelectedDepartment("");
    };

    const removeDepartment = (department) => {
        setForm(current => ({
            ...current,
            branches: current.branches.filter(item => item !== department)
        }));
    };

    const copySetPasswordLink = async () => {
        if (!createdInvitation?.setPasswordUrl) return;

        try {
            await navigator.clipboard.writeText(createdInvitation.setPasswordUrl);
            setLinkCopied(true);
            setError("");
        } catch {
            setError("Could not copy automatically. Open the Set Password link and copy it from the address bar.");
        }
    };

    const startEdit = (person) => {
        setEditingId(person._id);
        setForm({
            name: person.name || "",
            email: person.email || "",
            branches: normalizeDepartmentList(person.branches?.length ? person.branches : (person.branch ? [person.branch] : []))
        });
        setSelectedDepartment("");
        setMessage("");
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage("");
        setError("");

        if (form.branches.length === 0) {
            setError("Select at least one department before saving.");
            return;
        }

        setSubmitting(true);
        try {
            if (editingId) {
                const previousFaculty = faculty;
                const optimisticBranches = normalizeDepartmentList(form.branches);
                setFaculty(current => current.map(person =>
                    person._id === editingId
                        ? { ...person, name: form.name, branches: optimisticBranches }
                        : person
                ));
                setMessage("Faculty details updated. Saving…");
                try {
                    const data = await apiRequest(`/placement/faculty/${editingId}`, {
                        method: "PATCH",
                        body: JSON.stringify({ name: form.name, branches: form.branches })
                    });
                    setMessage(data.message || "Faculty details updated successfully.");
                } catch (err) {
                    setFaculty(previousFaculty);
                    throw err;
                }
            } else {
                const data = await apiRequest("/placement/faculty", {
                    method: "POST",
                    body: JSON.stringify({
                        name: form.name,
                        email: form.email,
                        branches: form.branches
                    })
                });
                setMessage(data.message || "Faculty invitation sent successfully.");
                setCreatedInvitation({
                    name: data.faculty?.name || form.name.trim(),
                    email: data.faculty?.email || form.email.trim(),
                    setPasswordUrl: data.setPasswordUrl || ""
                });
                setLinkCopied(false);
            }

            resetForm();
            await loadFaculty();
        } catch (err) {
            setError(err.message || (editingId ? "Failed to update faculty." : "Failed to create faculty account."));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <><PlacementOfficerNav /><main className="faculty-management">
            <header className="faculty-page-header">
                <div>
                    <Link to="/placement-dashboard">← Officer Dashboard</Link>
                    <p>PLACEMENT OPERATIONS</p>
                    <h1>Faculty Management</h1>
                    <span>Manage faculty access and assign one or more departments to each faculty member.</span>
                </div>
                <div className="faculty-count"><strong>{faculty.length}</strong><span>Faculty accounts</span></div>
            </header>

            {createdInvitation && (
                <section className="faculty-invite-result" aria-live="polite">
                    <div className="faculty-invite-result-icon" aria-hidden="true">✓</div>
                    <div className="faculty-invite-result-content">
                        <span className="faculty-invite-eyebrow">OFFICER ACCOUNT CREATED</span>
                        <h2>{createdInvitation.name} can set their password</h2>
                        <p>
                            An invitation email was sent to <strong>{createdInvitation.email}</strong>.
                            You can also share the setup link directly with the officer.
                        </p>
                        {createdInvitation.setPasswordUrl ? (
                            <div className="faculty-invite-actions">
                                <a
                                    className="faculty-set-password-link"
                                    href={createdInvitation.setPasswordUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Set Password <span aria-hidden="true">↗</span>
                                </a>
                                <button type="button" className="faculty-copy-link-button" onClick={copySetPasswordLink}>
                                    {linkCopied ? "✓ Link copied" : "Copy setup link"}
                                </button>
                            </div>
                        ) : (
                            <p className="faculty-invite-link-note">
                                The email invitation was sent. The setup link was not returned by the server; ask the officer to use the link in their email.
                            </p>
                        )}
                        <small>This is a one-time setup link and expires after 24 hours. It is shown here only after account creation.</small>
                    </div>
                    <button
                        type="button"
                        className="faculty-invite-dismiss"
                        aria-label="Dismiss password setup link"
                        onClick={() => {
                            setCreatedInvitation(null);
                            setLinkCopied(false);
                        }}
                    >
                        ×
                    </button>
                </section>
            )}

            <section className="faculty-panel">
                <div className="faculty-form-heading">
                    <div>
                        <h2>{editingId ? "Edit faculty member" : "Add a faculty member"}</h2>
                        <p>{editingId
                            ? "Update the faculty member's profile and department responsibilities. Login credentials remain unchanged."
                            : "Create a faculty account and send a secure invitation to set their password."}</p>
                    </div>
                    {editingId && <span className="faculty-editing-label">EDITING ACCOUNT</span>}
                </div>

                <form className="faculty-form" onSubmit={handleSubmit}>
                    <label>
                        Full name
                        <input
                            required
                            value={form.name}
                            onChange={event => setForm({ ...form, name: event.target.value })}
                            placeholder="Faculty member's name"
                        />
                    </label>

                    <label>
                        Official email
                        <input
                            required
                            type="email"
                            value={form.email}
                            disabled={Boolean(editingId)}
                            onChange={event => setForm({ ...form, email: event.target.value })}
                            placeholder="name@college.edu"
                        />
                        {editingId && <small className="faculty-field-hint">Email is locked to protect the existing login account.</small>}
                    </label>

                    <label>
                        Assign departments
                        <select
                            value={selectedDepartment}
                            onChange={event => addDepartment(event.target.value)}
                        >
                            <option value="">Choose a department to add</option>
                            {DEPARTMENTS.filter(department => !form.branches.includes(department)).map(department => (
                                <option value={department} key={department}>{getDepartmentDisplayName(department)}</option>
                            ))}
                        </select>
                    </label>

                    <div className="faculty-department-selection">
                        <div className="faculty-department-selection-head">
                            <strong>Assigned departments</strong>
                            <span>{form.branches.length} selected</span>
                        </div>
                        {form.branches.length ? (
                            <div className="faculty-department-chips">
                                {form.branches.map(department => (
                                    <span className="faculty-department-chip" key={department}>
                                        {getDepartmentDisplayName(department)}
                                        <button type="button" onClick={() => removeDepartment(department)} aria-label={`Remove ${department}`}>×</button>
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="faculty-no-departments">No departments selected. Add at least one using the dropdown.</p>
                        )}
                    </div>

                    <div className="faculty-form-actions">
                        <button type="submit" disabled={submitting || form.branches.length === 0}>
                            {submitting
                                ? (editingId ? "Saving changes..." : "Sending invitation...")
                                : (editingId ? "Save faculty changes" : "Create account & send invite")}
                        </button>
                        {editingId && <button type="button" className="faculty-cancel-button" onClick={resetForm} disabled={submitting}>Cancel</button>}
                    </div>
                </form>

                {message && <div className="faculty-alert success">{message}</div>}
                {error && <div className="faculty-alert error">{error}</div>}
            </section>

            <section className="faculty-panel">
                <div className="faculty-list-heading">
                    <div><h2>Faculty directory</h2><p>Review assigned departments and update faculty responsibilities.</p></div>
                    <span>Role-based accounts</span>
                </div>

                {loading ? <FacultyManagementSkeleton /> : faculty.length === 0 ? (
                    <EmptyState
                        icon="♙"
                        title="No faculty accounts yet"
                        description="Faculty accounts will appear here after you create an account and send its invitation using the form above."
                        className="faculty-empty"
                    />
                ) : (
                    <div className="faculty-table-wrap">
                        <table className="faculty-table">
                            <thead><tr><th>Name</th><th>Email</th><th>Assigned departments</th><th>Account status</th><th>Actions</th></tr></thead>
                            <tbody>
                                {faculty.map(person => (
                                    <tr key={person._id}>
                                        <td><strong>{person.name}</strong></td>
                                        <td>{person.email}</td>
                                        <td>
                                            <div className="faculty-directory-departments">
                                                {(person.branches?.length ? person.branches : (person.branch ? [person.branch] : [])).map(department => (
                                                    <span key={department}>{getDepartmentDisplayName(department)}</span>
                                                ))}
                                            </div>
                                        </td>
                                        <td><span className={person.isActive ? "faculty-status active" : "faculty-status pending"}>{person.isActive ? "Active / Invited" : "Inactive"}</span></td>
                                        <td><button type="button" className="faculty-edit-button" onClick={() => startEdit(person)}>Edit</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main></>
    );
}
