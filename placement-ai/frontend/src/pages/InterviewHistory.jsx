
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getInterviewHistory } from "../services/interviewService";
import "./InterviewHistory.css";
import { InterviewHistorySkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/ui/EmptyState";
import StudentSidebar from "../components/StudentSidebar";

function InterviewHistory() {
    const navigate = useNavigate();

    const [interviews, setInterviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const data = await getInterviewHistory();
                setInterviews(data.interviews || []);
            } catch (err) {
                setError(err.message || "Failed to load interview history.");
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, []);

    return (
        <><StudentSidebar /><div className="interview-history-page">
            <header className="history-header">
                <div>
                    <h1>Interview History</h1>
                    <p>Track your interview practice and performance.</p>
                </div>
            </header>

            {loading && (
                <InterviewHistorySkeleton />
            )}

            {error && (
                <div className="history-error" role="alert">
                    {error} <button type="button" className="p360-button" onClick={() => window.location.reload()}>Try again</button>
                </div>
            )}

            {!loading && !error && interviews.length === 0 && (
                <EmptyState
                    icon="▤"
                    title="No interviews yet"
                    description="Your completed AI mock interviews will be saved here so you can review your progress."
                    action={<button className="p360-button" onClick={() => navigate("/ai-interview")}>Start mock interview</button>}
                    className="history-empty"
                />
            )}

            {!loading && interviews.length > 0 && (
                <>
                    <div className="history-stats">
                        <div className="history-stat-card">
                            <h3>Total Interviews</h3>
                            <p>{interviews.length}</p>
                        </div>

                        <div className="history-stat-card">
                            <h3>Completed</h3>
                            <p>
                                {interviews.filter(
                                    (interview) => interview.completed
                                ).length}
                            </p>
                        </div>

                        <div className="history-stat-card">
                            <h3>Average Score</h3>
                            <p>
                                {(
                                    interviews.reduce(
                                        (sum, interview) =>
                                            sum + (interview.averageScore || 0),
                                        0
                                    ) / interviews.length
                                ).toFixed(1)}
                            </p>
                        </div>
                    </div>

                    <div className="history-list">
                        {interviews.map((interview) => (
                            <div
                                className="history-card"
                                key={interview._id}
                            >
                                <div className="history-card-info">
                                    <h2>{interview.role}</h2>
                                    <span className="history-interview-mode">{interview.interviewMode === "voice" ? "Voice interview" : "Text interview"}</span>
                                    {interview.department && <p className="history-department">{interview.department}</p>}

                                    <p>
                                        {new Date(
                                            interview.createdAt
                                        ).toLocaleDateString()}
                                    </p>

                                    <div className="history-skills">
                                        {interview.skills.map(
                                            (skill, index) => (
                                                <span key={index}>
                                                    {skill}
                                                </span>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="history-card-score">
                                    <h3>
{Math.round(interview.averageScore)}/100                                    </h3>

                                    <span
                                        className={
                                            interview.completed
                                                ? "completed-status"
                                                : "incomplete-status"
                                        }
                                    >
                                        {interview.completed
                                            ? "Completed"
                                            : "In Progress"}
                                    </span>
                                </div>

                                <button
                                    onClick={() =>
                                        navigate(
                                            `/interview-results/${interview._id}`
                                        )
                                    }
                                >
                                    View Results
                                </button>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div></>
    );
}

export default InterviewHistory;
