
import { Fragment, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import StudentImport from "../components/StudentImport";
import "./PlacementStudents.css";
import { DEPARTMENTS, getDepartmentDisplayName } from "../constants/departments";
import { StudentDirectorySkeleton } from "../components/SkeletonLoader";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import EmptyState from "../components/ui/EmptyState";

const PlacementStudents = () => {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);
    const [branchFilter, setBranchFilter] = useState("");
    const [yearFilter, setYearFilter] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const [editingAcademicStudent, setEditingAcademicStudent] = useState(null);
    const [academicForm, setAcademicForm] = useState({ name: "", branch: "", graduationYear: "" });
    const [academicSaving, setAcademicSaving] = useState(false);
    const [academicError, setAcademicError] = useState("");
    const [academicSuccess, setAcademicSuccess] = useState("");

    const fetchStudents = async () => {
        try {
            setError("");

            const params = new URLSearchParams({
                page: page.toString(),
                limit: "10",
                search,
                branch: branchFilter,
                studyYear: yearFilter
            });

            // Only send isActive when the officer explicitly chooses a status.
            // Sending an empty string is interpreted by the backend as false,
            // which unintentionally filters the directory to inactive students.
            if (statusFilter !== "all") {
                params.set("isActive", statusFilter === "active" ? "true" : "false");
            }

            const data = await apiRequest(
                `/placement/students?${params.toString()}`
            );

            setStudents(data.students || []);
            setPagination(data.pagination || null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleStatusChange = async (studentId, currentStatus) => {
        try {
            const data = await apiRequest(
                `/placement/students/${studentId}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        isActive: !currentStatus
                    })
                }
            );

            alert(data.message || "Student status updated successfully!");

            fetchStudents();
        } catch (err) {
            alert(err.message);
        }
    };

    const openAcademicEditor = (student) => {
        setEditingAcademicStudent(student._id);
        setAcademicForm({
            name: student.name || "",
            branch: student.branch || "",
            graduationYear: student.graduationYear ? String(student.graduationYear) : ""
        });
        setAcademicError("");
        setAcademicSuccess("");
    };

    const handleAcademicFormChange = (event) => {
        const { name, value } = event.target;
        setAcademicForm(current => ({ ...current, [name]: value }));
    };

    const handleAcademicSave = async (event, studentId) => {
        event.preventDefault();
        try {
            setAcademicSaving(true);
            setAcademicError("");
            const data = await apiRequest(`/placement/students/${studentId}/academic-info`, {
                method: "PATCH",
                body: JSON.stringify({
                    name: academicForm.name,
                    branch: academicForm.branch,
                    graduationYear: Number(academicForm.graduationYear)
                })
            });
            setAcademicSuccess(data.message || "Academic information updated.");
            setEditingAcademicStudent(null);
            await fetchStudents();
        } catch (err) {
            setAcademicError(err.message || "Unable to correct the academic information.");
        } finally {
            setAcademicSaving(false);
        }
    };

    const handleResendSetupEmail = async (studentId) => {
        if (!window.confirm("Send a fresh password-setup email to this student?")) return;
        try {
            const data = await apiRequest(
                `/placement/students/${studentId}/resend-invitation`,
                { method: "POST" }
            );
            alert(data.message || "Invitation email sent.");
            fetchStudents();
        } catch (err) {
            alert(err.message);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchStudents();
        }, search ? 300 : 0);

        return () => clearTimeout(timer);
    }, [page, search, statusFilter, branchFilter, yearFilter, refreshKey]);

    if (loading) {
        return <><PlacementOfficerNav /><StudentDirectorySkeleton /></>;
    }

    if (error) {
        return <><PlacementOfficerNav /><p className="analytics-error">{error}</p></>;
    }

    return (
        <><PlacementOfficerNav /><div className="placement-students-page">

            <header className="students-header">
                <h1>Student Management</h1>
                <p>View, search, filter, and manage registered students.</p>
            </header>

            <section className="students-section student-add-section">
                <StudentImport
                    onImportSuccess={() => {
                        // After adding/importing, clear any filters that could hide the new record
                        // and force a fresh directory request even when already on page 1.
                        setSearch("");
                        setStatusFilter("all");
                        setBranchFilter("");
                        setYearFilter("");
                        setPage(1);
                        setRefreshKey(value => value + 1);
                    }}
                />
            </section>

            <section className="students-section">

                <h2>Student Directory</h2>
                {academicSuccess && <p className="student-form-success" role="status">{academicSuccess}</p>}

                <div className="students-filter-bar">

                    <input
                        type="text"
                        placeholder="Search by name or email..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                    />

                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="all">All Students</option>
                        <option value="active">Active Students</option>
                        <option value="inactive">Inactive Students</option>
                    </select>

                    <select
                        value={branchFilter}
                        onChange={(e) => {
                            setBranchFilter(e.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="">All Branches</option>
                        {DEPARTMENTS.map(department => (
                            <option value={department} key={department}>{getDepartmentDisplayName(department)}</option>
                        ))}
                    </select>

                    <select
                        value={yearFilter}
                        onChange={(e) => {
                            setYearFilter(e.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="">All Study Years</option>
                        <option value="1">First year</option>
                        <option value="2">Second year</option>
                        <option value="3">Third year</option>
                        <option value="4">Final year</option>
                    </select>

                </div>

                {students.length === 0 ? (
                    <EmptyState
                        icon="♙"
                        title={search || branchFilter || yearFilter || statusFilter !== "all" ? "No students match these filters" : "No students in the directory yet"}
                        description={search || branchFilter || yearFilter || statusFilter !== "all" ? "Try changing your search or filters to find the student you need." : "Import your student list above to populate the directory with registered students."}
                        action={search || branchFilter || yearFilter || statusFilter !== "all" ? <button type="button" className="p360-button p360-button--secondary" onClick={() => { setSearch(""); setStatusFilter("all"); setBranchFilter(""); setYearFilter(""); setPage(1); }}>Clear filters</button> : null}
                    />
                ) : (
                    <div className="students-table-container">
                        <table className="students-table">

                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Branch</th>
                                    <th>Academic Year</th>
                                    <th>Graduation Year</th>
                                    <th>Account activation</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {students.map((student) => (
                                    <Fragment key={student._id}>
                                        <tr>
                                            <td>{student.name}</td>
                                            <td>{student.email}</td>
                                            <td>{student.branch ? getDepartmentDisplayName(student.branch) : "N/A"}</td>
                                            <td>{student.academicYearInfo?.yearLabel || "Needs review"}</td>
                                            <td>{student.graduationYear || "N/A"}</td>
                                            <td>
                                                <span className={`student-status ${student.isActive ? (student.hasPassword ? "active" : "invited") : (student.hasPassword ? "inactive" : "pending")}`}>
                                                    {student.isActive
                                                        ? (student.hasPassword ? "Activated" : "Setup pending")
                                                        : (student.hasPassword ? "Deactivated" : "Not activated")}
                                                </span>
                                            </td>
                                            <td><div className="student-row-actions">
                                                <button
                                                    className="student-action-btn"
                                                    type="button"
                                                    onClick={() => openAcademicEditor(student)}
                                                >
                                                    Correct info
                                                </button>
                                                <button
                                                    className={`student-action-btn ${student.isActive ? "deactivate" : ""}`}
                                                    type="button"
                                                    onClick={() => handleStatusChange(student._id, student.isActive)}
                                                >
                                                    {student.isActive ? "Deactivate" : "Activate"}
                                                </button>
                                                {student.hasPassword === false ? (
                                                    <button className="student-action-btn" type="button" onClick={() => handleResendSetupEmail(student._id)}>
                                                        Resend Setup Email
                                                    </button>
                                                ) : null}
                                                </div>
                                            </td>
                                        </tr>
                                        {editingAcademicStudent === student._id ? (
                                            <tr className="academic-correction-row">
                                                <td colSpan="7">
                                                    <form onSubmit={(event) => handleAcademicSave(event, student._id)}>
                                                        <div className="academic-correction-heading">
                                                            <div><strong>Correct student information</strong><span>Changes to graduation year also update this student's dashboard classification.</span></div>
                                                            <button type="button" className="student-action-btn" onClick={() => { setEditingAcademicStudent(null); setAcademicError(""); }}>Close</button>
                                                        </div>
                                                        <div className="academic-correction-fields">
                                                            <label>Student name<input name="name" value={academicForm.name} onChange={handleAcademicFormChange} maxLength="100" required /></label>
                                                            <label>Branch<select name="branch" value={academicForm.branch} onChange={handleAcademicFormChange} required><option value="">Select branch</option>{DEPARTMENTS.map(department => <option value={department} key={department}>{getDepartmentDisplayName(department)}</option>)}</select></label>
                                                            <label>Graduation year<input name="graduationYear" type="number" min="2000" max="2100" step="1" value={academicForm.graduationYear} onChange={handleAcademicFormChange} required /></label>
                                                        </div>
                                                        {academicError && <p className="student-form-error" role="alert">{academicError}</p>}
                                                        <div className="academic-correction-actions">
                                                            <button type="submit" className="student-primary-button" disabled={academicSaving}>{academicSaving ? "Saving..." : "Save academic details"}</button>
                                                        </div>
                                                    </form>
                                                </td>
                                            </tr>
                                        ) : null}
                                    </Fragment>
                                ))}
                            </tbody>

                        </table>
                    </div>
                )}

                {pagination && (
                    <div className="students-pagination">

                        <button
                            onClick={() => setPage(page - 1)}
                            disabled={page === 1}
                        >
                            Previous
                        </button>

                        <span>
                            Page {pagination.currentPage} of {pagination.totalPages}
                        </span>

                        <button
                            onClick={() => setPage(page + 1)}
                            disabled={page >= pagination.totalPages}
                        >
                            Next
                        </button>

                    </div>
                )}

            </section>

        </div></>
    );
};

export default PlacementStudents;
