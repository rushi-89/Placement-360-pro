
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getInterviewResult } from "../services/interviewService";

import "./InterviewResults.css";
import StudentSidebar from "../components/StudentSidebar";
import { InterviewResultsSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/ui/EmptyState";

function InterviewResults() {
    const { interviewId } = useParams();
    const navigate = useNavigate();

    const [interview, setInterview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchResults = async () => {
            try {
                const data = await getInterviewResult(interviewId);

                setInterview(data.interview || data.data || data);

            } catch (err) {
                setError(err.message || "Failed to load interview results.");
            } finally {
                setLoading(false);
            }
        };

        fetchResults();
    }, [interviewId]);

    if (loading) {
        return (
            <><StudentSidebar /><div className="results-page"><InterviewResultsSkeleton /></div></>
        );
    }

    if (error || !interview) {
        return (
            <><StudentSidebar /><div className="results-page">
                <EmptyState
                    icon="▤"
                    title={error ? "Unable to load results" : "No interview results found"}
                    description={error || "Finish a mock interview to see your results here."}
                    action={<button type="button" className="p360-button" onClick={() => navigate("/interview-history")}>Back to interview history</button>}
                />
            </div></>
        );
    }

    const history = interview.history || [];

    const score = interview.averageScore || 0;

    return (
        <><StudentSidebar /><div className="results-page">

            <header className="results-header">
                <div>
                    <h1>Interview Results</h1>
                    <p>{interview.department ? `${interview.department} · ` : ""}{interview.role} Mock Interview</p>
                </div>
            </header>

            <section className="results-summary">

                <div className="result-card">
                    <span>Overall Score</span>
<h2>{Math.round(score)}/100</h2>
                </div>

                <div className="result-card">
                    <span>Questions Attempted</span>
                    <h2>{history.length}</h2>
                </div>

                <div className="result-card">
                    <span>Interview Status</span>
                    <h2>
                        {interview.completed ? "Completed" : "Incomplete"}
                    </h2>
                </div>

            </section>

            <section className="results-details">
                <h2>Performance Review</h2>

                <p>
                    Department: <strong>{interview.department || interview.studentId?.branch || "Not recorded"}</strong>
                </p>
                <p>
                    Role: <strong>{interview.role}</strong>
                </p>

                <p>
                    Skills: <strong>{interview.skills?.join(", ")}</strong>
                </p>

                <h2>Question-wise Feedback</h2>

                {history.length === 0 ? (
                    <EmptyState icon="✎" title="No answers recorded" description="This interview ended before any answer was saved." />
                ) : (
                    history.map((item, index) => (
                        <div className="result-question-card" key={index}>

                            <h3>Question {index + 1}</h3>

                            <p className="result-question">
                                {item.question?.question ||
                                    item.question ||
                                    "Question details unavailable"}
                            </p>

                            <h4>Your Answer</h4>

                            <p>
                                {item.studentAnswer ||
                                    item.answer ||
                                    "No answer recorded"}
                            </p>

                            <h4>AI Evaluation</h4>

                            <p>
                               Score: {item.evaluation?.score ??
    item.score ?? "N/A"}/100
                            </p>

                            <p>
                                Feedback: {item.evaluation?.feedback ||
                                    item.feedback ||
                                    "No feedback available"}
                            </p>

                        </div>
                    ))
                )}

            </section>

        </div></>
    );
}

export default InterviewResults;
