import { apiRequest } from "../services/api";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./StudentDashboard.css";
import { getInterviewHistory } from "../services/interviewService";
import { getDepartmentDisplayName } from "../constants/departments";
import { DashboardSkeleton } from "../components/SkeletonLoader";
import CountUpNumber from "../components/CountUpNumber";
function StudentDashboard() {
    const navigate = useNavigate();

    const [student, setStudent] = useState(
        JSON.parse(localStorage.getItem("user")) || {}
    );

    const [dashboard, setDashboard] = useState({
        totalInterviews: 0,
        completedInterviews: 0,
        averageScore: 0,
        totalQuestionsAttempted: 0
    });

    const [recentInterviews, setRecentInterviews] = useState([]);
    const [mentorFeedback, setMentorFeedback] = useState([]);
    const [mentorFeedbackError, setMentorFeedbackError] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

   const handleLogout = () => {
    const confirmLogout = window.confirm(
        "Are you sure you want to logout from Placement 360?"
    );

    if (!confirmLogout) {
        return;
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login", { replace: true });
};
    const handleMenuClick = async (item) => {
    if (item.path) {
        navigate(item.path);
        return;
    }

    if (
        item.name === "Skill Gap Analysis" ||
        item.name === "Learning Roadmap"
    ) {
        try {
            const data = await getInterviewHistory();

            const latestInterview = data.interviews?.find(
                interview => interview.completed
            );

            if (!latestInterview) {
                alert("Please complete an AI mock interview first.");
                return;
            }

            if (item.name === "Skill Gap Analysis") {
                navigate(`/skill-gap-analysis/${latestInterview._id}`);
            } else {
                navigate(`/learning-roadmap/${latestInterview._id}`);
            }

        } catch (error) {
            alert(error.message || "Unable to open this feature.");
        }
    }
};

    useEffect(() => {
        
const fetchDashboard = async () => {
    try {
        const token = localStorage.getItem("token");

        if (!token) {
            navigate("/login");
            return;
        }

        const data = await apiRequest("/students/me/dashboard");

        if (!data.success) {
            throw new Error(
                data.message || "Failed to load dashboard."
            );
        }

        setStudent(data.student);
        setDashboard(data.dashboard);
        setRecentInterviews(data.recentInterviews || []);

        localStorage.setItem(
            "user",
            JSON.stringify({
                ...JSON.parse(localStorage.getItem("user") || "{}"),
                ...data.student
            })
        );

        try {
            const mentoringData = await apiRequest("/students/me/mentor-feedback");
            setMentorFeedback(mentoringData.feedback || []);
            setMentorFeedbackError("");
        } catch (feedbackErr) {
            setMentorFeedbackError("Mentoring feedback is temporarily unavailable. Please refresh the page.");
        }

    } catch (err) {
        setError(err.message);
    } finally {
        setLoading(false);
    }
};

fetchDashboard();


        
    }, [navigate]);

const menuItems = [
    { icon: "⌂", name: "Overview", active: true },
    { icon: "◉", name: "My Profile", path: "/student-profile" },
    { icon: "✧", name: "AI Mock Interview", path: "/ai-interview" },
    { icon: "▤", name: "Placement Drives", path: "/student-placement-drives" },
    { icon: "▤", name: "Interview History", path: "/interview-history" },
    { icon: "✉", name: "Mentor Feedback", section: "mentor-feedback" },
    { icon: "◎", name: "Skill Gap Analysis" },
    { icon: "↗", name: "Learning Roadmap" }
];

    return (
        <div className="student-layout">

            <aside className="student-sidebar">
                <div className="student-brand">
                    Placement <span>360</span>
                </div>

                <p className="sidebar-label">MAIN MENU</p>

                <nav className="student-nav">
    {menuItems.map((item) => (
        <div
            key={item.name}
            className={`nav-item ${item.active ? "active" : ""}`}
           onClick={() => item.section
                ? document.getElementById(item.section)?.scrollIntoView({ behavior: "smooth" })
                : handleMenuClick(item)}
            style={{
                cursor: item.path || item.section ? "pointer" : "default"
            }}
        >
            <span>{item.icon}</span>
            {item.name}
        </div>
    ))}
</nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-help">
                        <h4>Need help?</h4>
                        <p>Prepare smarter with Placement 360.</p>
                    </div>

                    <button
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        ↪ Logout
                    </button>
                </div>
            </aside>

            <main className="student-main">

                <header className="student-header">
                    <div>
                        <p className="header-date">STUDENT PORTAL</p>
                        <h2>Dashboard Overview</h2>
                    </div>

                    <div className="student-user">
                        <div className="user-avatar">
                            {student.name?.charAt(0)?.toUpperCase() || "S"}
                        </div>

                        <div>
                            <h4>{student.name || "Student"}</h4>
                            <p>Student</p>
                        </div>
                    </div>
                </header>

                <section className="welcome-banner">
                    <div>
                        <p className="welcome-tag">
                            YOUR PLACEMENT JOURNEY
                        </p>

                        <h1>
                            Welcome back, {student.name?.split(" ")[0] || "Student"}!
                        </h1>

                        <p>
                            Every step you take today brings you closer
                            to your dream career.
                        </p>

                       <button
    className="start-interview-btn"
    onClick={() => navigate("/ai-interview")}
>
    Start AI Interview <span>→</span>
</button>
                    </div>

                    <div className="welcome-decoration">
                        <div className="decoration-circle">360°</div>
                    </div>
                </section>

                {loading ? (
                    <DashboardSkeleton />
                ) : error ? (
                    <p style={{ color: "#ff6b6b" }}>{error}</p>
                ) : (
                    <>
                        <section className="stats-grid">

                            <div className="stat-card">
                                <div className="stat-icon purple">✧</div>
                                <p>Interviews Completed</p>
                                <h2><CountUpNumber value={dashboard.completedInterviews} /></h2>
                                <span>Keep practicing!</span>
                            </div>

                            <div className="stat-card">
                                <div className="stat-icon blue">◎</div>
                                <p>Average Score</p>
<h2><CountUpNumber value={Math.round(dashboard.averageScore)} suffix="/100" /></h2>                                <span>Across your answers</span>
                            </div>

                            <div className="stat-card">
                                <div className="stat-icon green">↗</div>
                                <p>Questions Attempted</p>
                                <h2><CountUpNumber value={dashboard.totalQuestionsAttempted} /></h2>
                                <span>Keep learning!</span>
                            </div>

                            <div className="stat-card">
                                <div className="stat-icon orange">◷</div>
                                <p>Total Interviews</p>
                                <h2><CountUpNumber value={dashboard.totalInterviews} /></h2>
                                <span>Including incomplete interviews</span>
                            </div>

                        </section>

                        <section className="dashboard-grid">

                            <div className="dashboard-panel performance-panel">
                                <div className="panel-heading">
                                    <div>
                                        <h3>Performance Overview</h3>
                                        <p>Your interview performance</p>
                                    </div>
                                    <span className="panel-badge">
                                        Recent activity
                                    </span>
                                </div>

                                <div className="performance-content">
                                    <div className="score-circle">
                                        <div>
<h2><CountUpNumber value={Math.round(dashboard.averageScore)} suffix="/100" /></h2>                                            <span>Average score</span>
                                        </div>
                                    </div>

                                    <div className="performance-details">
                                        <div>
                                            Completed Interviews
                                            <strong>{dashboard.completedInterviews}</strong>
                                        </div>

                                        <div>
                                            Questions Attempted
                                            <strong>{dashboard.totalQuestionsAttempted}</strong>
                                        </div>

                                        <div>
                                            Total Interviews
                                            <strong>{dashboard.totalInterviews}</strong>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="dashboard-panel roadmap-panel">
                                <div className="panel-heading">
                                    <div>
                                        <h3>Student Profile</h3>
                                        <p>Your academic information</p>
                                    </div>
                                </div>

                                <div className="roadmap-task">
                                    <div>
                                        <h4>Branch</h4>
                                        <p>{student.branch ? getDepartmentDisplayName(student.branch) : "Not available"}</p>
                                    </div>
                                </div>

                                <div className="roadmap-task">
                                    <div>
                                        <h4>Graduation Year</h4>
                                        <p>{student.graduationYear || "Not available"}</p>
                                    </div>
                                </div>

                                <div className="roadmap-task">
                                    <div>
                                        <h4>Skills</h4>
                                        <p>
                                            {student.skills?.length
                                                ? student.skills.join(", ")
                                                : "No skills added yet"}
                                        </p>
                                    </div>
                                </div>
                            </div>

                        </section>

                        <section className="mentor-feedback-section" id="mentor-feedback">
                            <div className="mentor-feedback-heading">
                                <div>
                                    <p>FACULTY GUIDANCE</p>
                                    <h3>Mentor feedback</h3>
                                    <span>Notes and action items shared by your department faculty.</span>
                                </div>
                                <strong>{mentorFeedback.length} {mentorFeedback.length === 1 ? "note" : "notes"}</strong>
                            </div>

                            {mentorFeedbackError ? (
                                <p className="mentor-feedback-empty error">{mentorFeedbackError}</p>
                            ) : mentorFeedback.length === 0 ? (
                                <div className="mentor-feedback-empty">
                                    <b>No mentoring notes yet</b>
                                    <p>Your faculty feedback and follow-up tasks will appear here when shared.</p>
                                </div>
                            ) : (
                                <div className="mentor-feedback-list">
                                    {mentorFeedback.map(note => (
                                        <article className="mentor-feedback-card" key={note._id}>
                                            <div className="mentor-feedback-card-top">
                                                <div>
                                                    <b>{note.facultyId?.name || "Faculty member"}</b>
                                                    <small>{new Date(note.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small>
                                                </div>
                                                <span className={"mentor-status " + (note.status || "pending")}>
                                                    {(note.status || "pending").replace("_", " ")}
                                                </span>
                                            </div>
                                            <p className="mentor-feedback-message">{note.feedback}</p>
                                            {note.strengths?.length > 0 && (
                                                <div className="mentor-feedback-detail"><b>Strengths</b><span>{note.strengths.join(" · ")}</span></div>
                                            )}
                                            {note.improvementAreas?.length > 0 && (
                                                <div className="mentor-feedback-detail"><b>Areas to improve</b><span>{note.improvementAreas.join(" · ")}</span></div>
                                            )}
                                            {note.actionItems?.length > 0 && (
                                                <div className="mentor-feedback-detail"><b>Action items</b><span>{note.actionItems.join(" · ")}</span></div>
                                            )}
                                            {note.followUpDate && (
                                                <div className="mentor-feedback-followup">
                                                    Follow-up date: {new Date(note.followUpDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                                </div>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="quick-section">
                            <div className="section-title">
                                <h3>Recent Interviews</h3>
                                <p>Your latest interview activity</p>
                            </div>

                            <div className="quick-grid">
                                {recentInterviews.length > 0 ? (
                                    recentInterviews.map((interview) => (
                                        <div
                                            className="quick-card"
                                            key={interview.interviewId}
                                        >
                                            <div className="quick-icon">✧</div>
                                            <h4>{interview.role || "Mock Interview"}</h4>
                                            <p>
                                                Questions attempted: {interview.questionsAttempted}
                                            </p>
                                            <span>
                                                {interview.completed
                                                    ? "Completed"
                                                    : "In Progress"}
                                            </span>
                                        </div>
                                    ))
                                ) : (
                                    <p>No interviews yet. Start your first AI interview!</p>
                                )}
                            </div>
                        </section>
                    </>
                )}

                <footer className="student-footer">
                    © 2026 Placement 360. Empowering your career journey.
                </footer>

            </main>
        </div>
    );
}

export default StudentDashboard;
