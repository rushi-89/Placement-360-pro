import "./PlacementOfficerDashboard.css";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { getDepartmentDisplayName } from "../constants/departments";\nimport { DashboardSkeleton } from "../components/SkeletonLoader";

const PlacementOfficerDashboard = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await apiRequest("/placement/dashboard-stats");
                setStats(data.stats);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, []);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    if (loading) {
        return <DashboardSkeleton />;
    }

    if (error) {
        return <div className="placement-dashboard"><div className="dashboard-error"><h2>Unable to load dashboard</h2><p>{error}</p><button onClick={() => window.location.reload()}>Try again</button></div></div>;
    }

    return (
        <div className="placement-dashboard">
            <nav className="placement-nav">
                <Link to="/placement-dashboard" className="placement-brand">
                    <span className="brand-mark">P</span>
                    <span>Placement<span className="brand-highlight">360</span><small>OFFICER PORTAL</small></span>
                </Link>
                <div className="placement-nav-links">
                    <Link className="nav-link active" to="/placement-dashboard">Dashboard</Link>
                    <Link className="nav-link" to="/placement-students">Manage Students</Link>
                    <Link className="nav-link" to="/placement-analytics">Analytics</Link>
                    <Link className="nav-link" to="/placement-drives">Placement Drives</Link>
                </div>
                <button className="logout-button" onClick={handleLogout}>Log out <span>↗</span></button>
            </nav>

            <main className="dashboard-content">
                <section className="dashboard-hero">
                    <div>
                        <span className="eyebrow"><span className="status-dot" /> PLACEMENT OPERATIONS</span>
                        <h1>Good to see you, <span>Placement Officer.</span></h1>
                        <p>Manage student access, track readiness, and monitor placement performance from one workspace.</p>
                    </div>
                    <Link to="/placement-students" className="hero-action">Manage students <span>→</span></Link>
                </section>

                <section className="dashboard-section">
                    <div className="section-heading"><div><span className="section-kicker">AT A GLANCE</span><h2>Student overview</h2></div><span className="live-tag">Live database stats</span></div>
                    <div className="stats-container">
                        <article className="stat-card total-card"><div className="stat-icon">▤</div><p>Total students</p><h3>{stats.totalStudents}</h3><span className="stat-foot">Registered in the system</span></article>
                        <article className="stat-card active-card"><div className="stat-icon">✓</div><p>Active students</p><h3>{stats.activeStudents}</h3><span className="stat-foot">Can access their account</span></article>
                        <article className="stat-card inactive-card"><div className="stat-icon">◷</div><p>Inactive students</p><h3>{stats.inactiveStudents}</h3><span className="stat-foot">Awaiting activation</span></article>
                    </div>
                </section>

                <section className="dashboard-section">
                    <div className="section-heading"><div><span className="section-kicker">QUICK ACCESS</span><h2>Manage your workspace</h2></div></div>
                    <div className="quick-actions">
                        <Link to="/placement-students" className="action-card"><span className="action-icon blue">♙</span><div><h3>Student Management</h3><p>Import, search, filter, activate or deactivate student accounts.</p></div><span className="action-arrow">→</span></Link>
                        <Link to="/placement-faculty" className="action-card"><span className="action-icon blue">♧</span><div><h3>Faculty Management</h3><p>Create faculty accounts, assign departments, and send secure activation invitations.</p></div><span className="action-arrow">→</span></Link>
                        <Link to="/placement-analytics" className="action-card"><span className="action-icon violet">▥</span><div><h3>Placement Analytics</h3><p>Review interview results, student rankings, and branch performance.</p></div><span className="action-arrow">→</span></Link>
                        <Link to="/placement-drives" className="action-card"><span className="action-icon blue">↗</span><div><h3>Placement Drive Management</h3><p>Create company drives, set eligibility criteria, and manage application deadlines.</p></div><span className="action-arrow">→</span></Link>
                    </div>
                </section>

                <section className="dashboard-section distribution-section">
                    <div className="section-heading"><div><span className="section-kicker">STUDENT DEMOGRAPHICS</span><h2>Branch distribution</h2></div><span className="distribution-note">By department</span></div>
                    <div className="distribution-grid">
                        {stats.branchStats.map((branch) => {
                            const percent = stats.totalStudents ? Math.round((branch.count / stats.totalStudents) * 100) : 0;
                            return <div className="distribution-item" key={branch._id}><div className="distribution-label"><span>{branch._id ? getDepartmentDisplayName(branch._id) : "Unknown"}</span><strong>{branch.count} <small>({percent}%)</small></strong></div><div className="progress-track"><div className="progress-fill" style={{ width: percent + "%" }} /></div></div>;
                        })}
                    </div>
                </section>

                <section className="dashboard-section graduation-section">
                    <div className="section-heading"><div><span className="section-kicker">FUTURE GRADUATES</span><h2>Graduation year distribution</h2></div></div>
                    <div className="year-chips">{stats.graduationYearStats.map((year) => <div className="year-chip" key={year._id}><span>Class of {year._id || "N/A"}</span><strong>{year.count} students</strong></div>)}</div>
                </section>
                <footer className="placement-footer"><span>Placement360 · Officer Portal</span><span>Student success starts with preparation.</span></footer>
            </main>
        </div>
    );
};

export default PlacementOfficerDashboard;
