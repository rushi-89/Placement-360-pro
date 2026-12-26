
import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import "./StudentPerformanceAnalytics.css";
import { getDepartmentDisplayName } from "../constants/departments";
import { AnalyticsSkeleton } from "../components/SkeletonLoader";
import PlacementOfficerNav from "../components/PlacementOfficerNav";
import CountUpNumber from "../components/CountUpNumber";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from "recharts";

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

    const interviewStatusData = [
        { name: "Completed", value: Number(analytics?.completedInterviews) || 0 },
        { name: "Pending", value: Number(analytics?.pendingInterviews) || 0 }
    ].filter(item => item.value > 0);

    const branchChartData = branches.map(branch => ({
        branch: getDepartmentDisplayName(branch._id),
        averageScore: Number(branch.averageScore) || 0,
        interviews: Number(branch.totalInterviews) || 0,
        highestScore: Number(branch.highestScore) || 0
    }));

    const topStudentChartData = topStudents.slice(0, 8).map(student => ({
        name: student.name,
        averageScore: Number(student.averageScore) || 0,
        branch: getDepartmentDisplayName(student.branch)
    }));

    const hasInterviewStatus = interviewStatusData.length > 0;
    const hasBranchData = branchChartData.length > 0;
    const hasTopStudentData = topStudentChartData.length > 0;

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

        <section className="analytics-section analytics-visual-section">
            <h2>Performance insights</h2>
            <div className="analytics-chart-grid">
                <article className="analytics-chart-card">
                    <div className="analytics-chart-heading">
                        <h3>Interview completion</h3>
                        <p>Completed versus pending interviews</p>
                    </div>
                    {hasInterviewStatus ? (
                        <div className="analytics-chart">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={interviewStatusData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3}>
                                        <Cell fill="#0f7e8f" />
                                        <Cell fill="#d6a34a" />
                                    </Pie>
                                    <Tooltip formatter={(value) => [value, "Interviews"]} />
                                    <Legend verticalAlign="bottom" height={32} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <p className="analytics-chart-empty">No interview records available yet.</p>}
                </article>

                <article className="analytics-chart-card analytics-chart-card-wide">
                    <div className="analytics-chart-heading">
                        <h3>Average score by branch</h3>
                        <p>Average completed-interview score for each branch</p>
                    </div>
                    {hasBranchData ? (
                        <div className="analytics-chart analytics-chart-tall">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={branchChartData} layout="vertical" margin={{ top: 8, right: 24, left: 12, bottom: 8 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                    <XAxis type="number" tick={{ fill: "#647783", fontSize: 12 }} />
                                    <YAxis type="category" dataKey="branch" width={112} tick={{ fill: "#526873", fontSize: 12 }} />
                                    <Tooltip formatter={(value) => [Number(value).toFixed(2), "Average score"]} />
                                    <Bar dataKey="averageScore" name="Average score" fill="#0f7e8f" radius={[0, 5, 5, 0]} maxBarSize={26} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <p className="analytics-chart-empty">No branch performance data available yet.</p>}
                </article>

                <article className="analytics-chart-card analytics-chart-card-wide">
                    <div className="analytics-chart-heading">
                        <h3>Interview volume by branch</h3>
                        <p>Number of completed interviews recorded for each branch</p>
                    </div>
                    {hasBranchData ? (
                        <div className="analytics-chart analytics-chart-tall">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={branchChartData} margin={{ top: 12, right: 18, left: 0, bottom: 8 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="branch" tick={{ fill: "#647783", fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={58} />
                                    <YAxis allowDecimals={false} tick={{ fill: "#647783", fontSize: 12 }} />
                                    <Tooltip formatter={(value) => [value, "Completed interviews"]} />
                                    <Bar dataKey="interviews" name="Completed interviews" fill="#68aeb4" radius={[5, 5, 0, 0]} maxBarSize={42} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <p className="analytics-chart-empty">No branch interview data available yet.</p>}
                </article>

                <article className="analytics-chart-card analytics-chart-card-wide">
                    <div className="analytics-chart-heading">
                        <h3>Top student scores</h3>
                        <p>Average score across completed interviews · Top 8 students</p>
                    </div>
                    {hasTopStudentData ? (
                        <div className="analytics-chart analytics-chart-tall">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={topStudentChartData} layout="vertical" margin={{ top: 8, right: 24, left: 12, bottom: 8 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                    <XAxis type="number" tick={{ fill: "#647783", fontSize: 12 }} />
                                    <YAxis type="category" dataKey="name" width={124} tick={{ fill: "#526873", fontSize: 12 }} />
                                    <Tooltip formatter={(value) => [Number(value).toFixed(2), "Average score"]} labelFormatter={(label) => label} />
                                    <Bar dataKey="averageScore" name="Average score" fill="#21836b" radius={[0, 5, 5, 0]} maxBarSize={24} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <p className="analytics-chart-empty">No completed student scores available yet.</p>}
                </article>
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
