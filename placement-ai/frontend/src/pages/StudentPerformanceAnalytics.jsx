
import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import "./StudentPerformanceAnalytics.css";
import { getDepartmentDisplayName } from "../constants/departments";
import { AnalyticsSkeleton } from "../components/SkeletonLoader";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import CountUpNumber from "../components/CountUpNumber";

const StudentPerformanceAnalytics = () => {
    const [analytics, setAnalytics] = useState(null);
    const [topStudents, setTopStudents] = useState([]);
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchAnalytics = async () => {
            try {
                const [performanceData, topStudentsData, branchData] =
                    await Promise.all([
                        apiRequest("/placement/performance-analytics"),
                        apiRequest("/placement/top-performing-students"),
                        apiRequest("/placement/branch-performance")
                    ]);

                setAnalytics(performanceData.analytics);
                setTopStudents(topStudentsData.topStudents);
                setBranches(branchData.branches);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchAnalytics();
    }, []);

    if (loading) return <><PlacementOfficerNav /><AnalyticsSkeleton /></>;
    if (error) return <><PlacementOfficerNav /><p>{error}</p></>;

    
return (
    <><PlacementOfficerNav /><div className="analytics-page">
        <header className="analytics-header">
            <h1>Student Performance Analytics</h1>
            <p>Monitor interview performance, student rankings, and branch-wise results.</p>
        </header>

        <section className="analytics-section">
            <h2>Overall Interview Performance</h2>

            <div className="analytics-stats">
                <div className="analytics-card">
                    <p>Total Interviews</p>
                    <h3><CountUpNumber value={analytics.totalInterviews} /></h3>
                </div>

                <div className="analytics-card">
                    <p>Completed Interviews</p>
                    <h3><CountUpNumber value={analytics.completedInterviews} /></h3>
                </div>

                <div className="analytics-card">
                    <p>Pending Interviews</p>
                    <h3><CountUpNumber value={analytics.pendingInterviews} /></h3>
                </div>

                <div className="analytics-card">
                    <p>Average Score</p>
                    <h3><CountUpNumber value={analytics.overallAverageScore} decimals={2} /></h3>
                </div>

                <div className="analytics-card">
                    <p>Highest Score</p>
                    <h3><CountUpNumber value={analytics.highestScore} decimals={2} /></h3>
                </div>
            </div>
        </section>

        <section className="analytics-section">
            <h2>Top Performing Students</h2>

            <div className="analytics-table-container">
                <table className="analytics-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Branch</th>
                            <th>Average Score</th>
                            <th>Completed Interviews</th>
                        </tr>
                    </thead>

                    <tbody>
                        {topStudents.map((student) => (
                            <tr key={student._id}>
                                <td>{student.name}</td>
                                <td>{student.email}</td>
                                <td>{getDepartmentDisplayName(student.branch)}</td>
                                <td>
                                    <span className="score-badge">
                                        {student.averageScore.toFixed(2)}
                                    </span>
                                </td>
                                <td>{student.completedInterviews}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>

        <section className="analytics-section">
            <h2>Branch-wise Performance</h2>

            <div className="analytics-table-container">
                <table className="analytics-table">
                    <thead>
                        <tr>
                            <th>Branch</th>
                            <th>Total Interviews</th>
                            <th>Average Score</th>
                            <th>Highest Score</th>
                        </tr>
                    </thead>

                    <tbody>
                        {branches.map((branch) => (
                            <tr key={branch._id}>
                                <td>{branch._id ? getDepartmentDisplayName(branch._id) : "Unknown"}</td>
                                <td>{branch.totalInterviews}</td>
                                <td>
                                    <span className="score-badge">
                                        {branch.averageScore.toFixed(2)}
                                    </span>
                                </td>
                                <td>{branch.highestScore.toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    </div></>
);

};

export default StudentPerformanceAnalytics;
