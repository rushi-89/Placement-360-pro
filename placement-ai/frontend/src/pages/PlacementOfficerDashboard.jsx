import "./PlacementOfficerDashboard.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import { getDepartmentDisplayName } from "../constants/departments";
import { DashboardSkeleton } from "../components/SkeletonLoader";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import CountUpNumber from "../components/CountUpNumber";

const PlacementOfficerDashboard = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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


    if (loading) {
        return (
            <div className="placement-dashboard">
                <PlacementOfficerNav />
                <DashboardSkeleton />
            </div>
        );
    }

    if (error) {
        return <><PlacementOfficerNav /><div className="placement-dashboard"><div className="dashboard-error"><h2>Unable to load dashboard</h2><p>{error}</p><button onClick={() => window.location.reload()}>Try again</button></div></div></>;
    }

    return (
        <div className="placement-dashboard">
            <PlacementOfficerNav />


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
                        <article className="stat-card total-card"><div className="stat-icon">▤</div><p>Total students</p><h3><CountUpNumber value={stats.totalStudents} /></h3><span className="stat-foot">Registered in the system</span></article>
                        <article className="stat-card active-card"><div className="stat-icon">✓</div><p>Active students</p><h3><CountUpNumber value={stats.activeStudents} /></h3><span className="stat-foot">Can access their account</span></article>
                        <article className="stat-card inactive-card"><div className="stat-icon">◷</div><p>Inactive students</p><h3><CountUpNumber value={stats.inactiveStudents} /></h3><span className="stat-foot">Awaiting activation</span></article>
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
                    <div className="section-heading"><div><span className="section-kicker">STUDENT COHORTS</span><h2>Students by academic year</h2></div></div>
                    <div className="year-chips">{stats.graduationYearStats.map((year) => <div className="year-chip" key={String(year._id ?? "unknown")}><span>{year.yearLabel} · Class of {year._id || "Needs review"}</span><strong>{year.count} students</strong><small>{year.academicYear}</small></div>)}</div>
                </section>
                <footer className="placement-footer"><span>Placement360 · Officer Portal</span><span>Student success starts with preparation.</span></footer>
            </main>
        </div>
    );
};

export default PlacementOfficerDashboard;
