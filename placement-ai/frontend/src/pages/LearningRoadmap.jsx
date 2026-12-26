
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { generateRoadmap } from "../services/interviewService";
import "./LearningRoadmap.css";
import StudentSidebar from "../components/StudentSidebar";

function LearningRoadmap() {
    const { interviewId } = useParams();
    const navigate = useNavigate();

    const [durationDays, setDurationDays] = useState(7);
    const [roadmap, setRoadmap] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleGenerate = async () => {
        try {
            setLoading(true);
            setError("");
            setRoadmap(null);

            const data = await generateRoadmap(
                interviewId,
                durationDays
            );

            setRoadmap(data.roadmap);
        } catch (err) {
            setError(err.message || "Failed to generate roadmap.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <><StudentSidebar /><div className="roadmap-page">
            <header className="roadmap-header">
                <div>
                    <h1>Personalized Learning Roadmap</h1>
                    <p>Your AI-powered plan to improve placement readiness.</p>
                </div>

                <button onClick={() => navigate("/dashboard")}>
                    Dashboard
                </button>
            </header>

            {!roadmap && (
                <section className="roadmap-setup">
                    <h2>Choose Your Learning Duration</h2>

                    <select
                        value={durationDays}
                        onChange={(e) =>
                            setDurationDays(Number(e.target.value))
                        }
                    >
                        <option value={7}>7 Days</option>
                        <option value={14}>14 Days</option>
                        <option value={30}>30 Days</option>
                    </select>

                    <button
                        onClick={handleGenerate}
                        disabled={loading}
                    >
                        {loading
                            ? "Generating Roadmap..."
                            : "Generate My Roadmap"}
                    </button>
                </section>
            )}

            {error && (
                <div className="roadmap-error">
                    {error}
                </div>
            )}

            {roadmap && (
                <>
                    {(roadmap.isFallback || roadmap.analysisIsFallback) && (
                        <div className="roadmap-fallback-notice">
                            <strong>Backup learning plan</strong>
                            <p>
                                {roadmap.isFallback
                                    ? "The AI service was temporarily unavailable, so this plan was built from your saved interview scores, weak areas, and target skills."
                                    : "The AI analysis service was temporarily unavailable. Your roadmap was still personalized using your saved interview feedback and target skills."}
                            </p>
                        </div>
                    )}

                    <section className="roadmap-summary">
                        <h2>Your Learning Plan</h2>
                        <p>{roadmap.summary}</p>
                        <span>{roadmap.totalDays} Days Plan</span>
                    </section>

                    <section className="roadmap-days">
                        {roadmap.learningPlan.map((day) => (
                            <div className="roadmap-day" key={day.day}>
                                <div className="day-heading">
                                    <span>DAY {day.day}</span>
                                    <h2>{day.topic}</h2>
                                </div>

                                <div className="day-content">
                                    <h3>Learning Objective</h3>
                                    <p>{day.objective}</p>

                                    <h3>Activities</h3>
                                    <ul>
                                        {day.activities.map(
                                            (activity, index) => (
                                                <li key={index}>
                                                    {activity}
                                                </li>
                                            )
                                        )}
                                    </ul>

                                    <h3>Practice Task</h3>
                                    <p>{day.practiceTask}</p>
                                </div>
                            </div>
                        ))}
                    </section>

                    <section className="roadmap-advice">
                        <h2>Final Career Advice</h2>
                        <p>{roadmap.finalAdvice}</p>
                    </section>

                    <button
                        className="roadmap-back-button"
                        onClick={() => navigate("/dashboard")}
                    >
                        Back to Dashboard
                    </button>
                </>
            )}
        </div></>
    );
}

export default LearningRoadmap;
