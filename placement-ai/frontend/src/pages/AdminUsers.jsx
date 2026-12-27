import { useEffect, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    GraduationCap,
    RefreshCw,
    Search,
    Users
} from "lucide-react";
import { apiRequest } from "../services/api";
import { DEPARTMENTS, getDepartmentDisplayName } from "../constants/departments";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import "./AdminUsers.css";

const PAGE_SIZE = 20;

const yearOptions = [
    { value: "1", label: "First Year (FY)" },
    { value: "2", label: "Second Year (SY)" },
    { value: "3", label: "Third Year (TY)" },
    { value: "4", label: "Final Year" }
];

const getAccountStatus = student => {
    if (student.isActive) return student.hasPassword ? "Active" : "Setup pending";
    return student.hasPassword ? "Deactivated" : "Not activated";
};

const getStatusClass = student => {
    if (student.isActive && student.hasPassword) return "active";
    if (student.isActive) return "pending";
    return "inactive";
};

const getInitials = name => String(name || "Student")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

export default function AdminUsers() {
    const [students, setStudents] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [search, setSearch] = useState("");
    const [studyYear, setStudyYear] = useState("");
    const [department, setDepartment] = useState("");
    const [accountStatus, setAccountStatus] = useState("all");
    const [page, setPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const loadUsers = async () => {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: String(PAGE_SIZE),
                    search: search.trim(),
                    branch: department,
                    studyYear,
                    includeAllYears: "true"
                });

                if (accountStatus !== "all") {
                    params.set("isActive", accountStatus === "active" ? "true" : "false");
                }

                // This API returns student accounts only, never faculty accounts.
                // Placement Office directory includes all academic years unless a year filter is selected.
                const result = await apiRequest("/placement/students?" + params.toString());

                if (active) {
                    setStudents(Array.isArray(result.students) ? result.students : []);
                    setPagination(result.pagination || null);
                }
            } catch (requestError) {
                if (active) {
                    setError(requestError.message || "Unable to load student accounts.");
                    setStudents([]);
                    setPagination(null);
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        const timer = setTimeout(loadUsers, search ? 250 : 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [page, search, studyYear, department, accountStatus, refreshKey]);

    const totalUsers = pagination?.totalStudents ?? students.length;
    const totalPages = pagination?.totalPages ?? 0;
    const hasFilters = Boolean(search || studyYear || department || accountStatus !== "all");

    const clearFilters = () => {
        setSearch("");
        setStudyYear("");
        setDepartment("");
        setAccountStatus("all");
        setPage(1);
    };

    return (
        <>
            <PlacementOfficerNav />
            <main className="admin-users-page">
                <header className="admin-users-header">
                    <div>
                        <span className="admin-users-eyebrow">PLACEMENT OFFICE</span>
                        <h1>Users</h1>
                        <p>View student accounts across all academic years. Faculty accounts are excluded.</p>
                    </div>
                    <button type="button" className="admin-users-refresh" onClick={() => setRefreshKey(value => value + 1)} disabled={loading}>
                        <RefreshCw size={15} className={loading ? "is-spinning" : ""} />
                        Refresh
                    </button>
                </header>

                <section className="admin-users-toolbar" aria-label="Filter student users">
                    <label className="admin-users-search">
                        <Search size={17} aria-hidden="true" />
                        <input
                            type="search"
                            value={search}
                            onChange={event => { setSearch(event.target.value); setPage(1); }}
                            placeholder="Search by student name or email"
                        />
                    </label>

                    <label className="admin-users-filter">
                        <span>Academic year</span>
                        <select value={studyYear} onChange={event => { setStudyYear(event.target.value); setPage(1); }}>
                            <option value="">All academic years</option>
                            {yearOptions.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
                        </select>
                    </label>

                    <label className="admin-users-filter">
                        <span>Department</span>
                        <select value={department} onChange={event => { setDepartment(event.target.value); setPage(1); }}>
                            <option value="">All departments</option>
                            {DEPARTMENTS.map(item => <option value={item} key={item}>{getDepartmentDisplayName(item)}</option>)}
                        </select>
                    </label>

                    <label className="admin-users-filter">
                        <span>Account status</span>
                        <select value={accountStatus} onChange={event => { setAccountStatus(event.target.value); setPage(1); }}>
                            <option value="all">All statuses</option>
                            <option value="active">Active accounts</option>
                            <option value="inactive">Inactive accounts</option>
                        </select>
                    </label>

                    {hasFilters && <button type="button" className="admin-users-clear" onClick={clearFilters}>Clear filters</button>}
                </section>

                <section className="admin-users-table-section">
                    <div className="admin-users-table-heading">
                        <div>
                            <h2>Student directory</h2>
                            <p>{loading ? "Updating results…" : totalUsers.toLocaleString() + " student " + (totalUsers === 1 ? "account" : "accounts")}</p>
                        </div>
                        <span className="admin-users-count"><Users size={15} /> {totalUsers.toLocaleString()} users</span>
                    </div>

                    {error && (
                        <div className="admin-users-message error" role="alert">
                            {error}
                            <button type="button" onClick={() => setRefreshKey(value => value + 1)}>Try again</button>
                        </div>
                    )}

                    {!error && loading && (
                        <div className="admin-users-loading" role="status">
                            <span className="admin-users-spinner" />
                            Loading student accounts…
                        </div>
                    )}

                    {!error && !loading && students.length === 0 && (
                        <div className="admin-users-empty">
                            <span><Users size={23} /></span>
                            <h3>No student accounts found</h3>
                            <p>{hasFilters ? "Try changing or clearing your filters." : "Student accounts will appear here when they are registered."}</p>
                            {hasFilters && <button type="button" onClick={clearFilters}>Clear filters</button>}
                        </div>
                    )}

                    {!error && !loading && students.length > 0 && (
                        <div className="admin-users-table-scroll">
                            <table className="admin-users-table">
                                <thead>
                                    <tr>
                                        <th>STUDENT</th>
                                        <th>DEPARTMENT</th>
                                        <th>ACADEMIC YEAR</th>
                                        <th>GRADUATION</th>
                                        <th>ACCOUNT STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {students.map(student => (
                                        <tr key={student._id}>
                                            <td>
                                                <div className="admin-users-person">
                                                    <span className="admin-users-avatar">{getInitials(student.name)}</span>
                                                    <span className="admin-users-person-copy">
                                                        <strong>{student.name || "Unnamed student"}</strong>
                                                        <small>{student.email || "No email on record"}</small>
                                                    </span>
                                                </div>
                                            </td>
                                            <td>{student.branch ? getDepartmentDisplayName(student.branch) : "Not assigned"}</td>
                                            <td>
                                                <span className="admin-users-year">
                                                    <GraduationCap size={14} />
                                                    {student.academicYearInfo?.yearLabel || "Needs review"}
                                                </span>
                                            </td>
                                            <td>{student.graduationYear || "—"}</td>
                                            <td>
                                                <span className={"admin-users-status " + getStatusClass(student)}>
                                                    <i />
                                                    {getAccountStatus(student)}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!error && !loading && pagination && totalPages > 1 && (
                        <footer className="admin-users-pagination">
                            <span>Page {pagination.currentPage} of {totalPages}</span>
                            <div>
                                <button type="button" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1}>
                                    <ChevronLeft size={16} /> Previous
                                </button>
                                <button type="button" onClick={() => setPage(value => Math.min(totalPages, value + 1))} disabled={page >= totalPages}>
                                    Next <ChevronRight size={16} />
                                </button>
                            </div>
                        </footer>
                    )}
                </section>
            </main>
        </>
    );
}
