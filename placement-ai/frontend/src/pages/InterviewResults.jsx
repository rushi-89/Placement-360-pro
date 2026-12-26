
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getInterviewResult } from "../services/interviewService";

import "./InterviewResults.css";
import StudentSidebar from "../components/StudentSidebar";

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
            <><StudentSidebar /><div className="results-page">
                <h2>Loading Interview Results...</h2>
            </div></>
        );
    }

    if (error) {
        return (
            <div className="results-page">
                <h2>Unable to load results</h2>
                <p>{error}</p>

                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    if (!interview) {
        return (
            <div className="results-page">
                <h2>No interview results found.</h2>
            </div>
        );
    }

    const history = interview.history || [];

    const score = interview.averageScore || 0;

    return (
        <div className="results-page">

            <header className="results-header">
                <div>
                    <h1>Interview Results</h1>
                    <p>{interview.role} Mock Interview</p>
                </div>

                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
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
                    Role: <strong>{interview.role}</strong>
                </p>

                <p>
                    Skills: <strong>{interview.skills?.join(", ")}</strong>
                </p>

                <h2>Question-wise Feedback</h2>

                {history.length === 0 ? (
                    <p>No answer history available.</p>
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
                            <button
    className="analysis-button"
    onClick={() =>
        navigate(`/skill-gap-analysis/${interviewId}`)
    }
>
    Analyze My Skills
</button>

                        </div>
                    ))
                )}

            </section>

            <button
                className="results-dashboard-btn"
                onClick={() => navigate("/dashboard")}
            >
                Return to Dashboard
            </button>

        </div>
    );
}

export default InterviewResults;
