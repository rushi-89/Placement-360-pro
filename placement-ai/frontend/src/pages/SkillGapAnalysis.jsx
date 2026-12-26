
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { analyzeInterview } from "../services/interviewService";
import "./SkillGapAnalysis.css";
import StudentSidebar from "../components/StudentSidebar";

function SkillGapAnalysis() {
    const { interviewId } = useParams();
    const navigate = useNavigate();

    const [analysis, setAnalysis] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchAnalysis = async () => {
            try {
                const data = await analyzeInterview(interviewId);
                setAnalysis(data.analysis);
            } catch (err) {
                setError(err.message || "Failed to load skill analysis.");
            } finally {
                setLoading(false);
            }
        };

        fetchAnalysis();
    }, [interviewId]);

    if (loading) {
        return (
            <><StudentSidebar /><div className="skill-analysis-page">
                <div className="analysis-loading">
                    <h2>Analyzing Your Skills...</h2>
                    <p>AI is evaluating your interview performance.</p>
                </div>
            </div></>
        );
    }

    if (error) {
        return (
            <div className="skill-analysis-page">
                <div className="analysis-error">
                    <h2>Analysis Failed</h2>
                    <p>{error}</p>
                    <button onClick={() => navigate("/dashboard")}>
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="skill-analysis-page">
            <header className="analysis-header">
                <div>
                    <h1>Skill Gap Analysis</h1>
                    <p>Understand your strengths and improve your weaknesses.</p>
                </div>
                
                <button onClick={() => navigate("/dashboard")}>
                    Dashboard
                </button>
            </header>

            <section className="analysis-summary">
                <h2>Overall Performance</h2>
                <p>{analysis.overallSummary}</p>
            </section>

            <div className="analysis-areas">
                <section className="analysis-card strong-card">
                    <h2>Strong Areas</h2>

                    {analysis.strongAreas.map((area, index) => (
                        <div className="analysis-item" key={index}>
                            <span>✓</span>
                            {area}
                        </div>
                    ))}
                </section>

                <section className="analysis-card weak-card">
                    <h2>Areas to Improve</h2>

                    {analysis.weakAreas.map((area, index) => (
                        <div className="analysis-item" key={index}>
                            <span>!</span>
                            {area}
                        </div>
                    ))}
                </section>
            </div>

            <section className="recommendations-section">
                <h2>Personalized Learning Recommendations</h2>

                <div className="recommendations-grid">
                    {analysis.recommendations.map((item, index) => (
                        <div className="recommendation-card" key={index}>
                            <div className="recommendation-top">
                                <h3>{item.topic}</h3>

                                <span
                                    className={`priority-badge ${item.priority.toLowerCase()}`}
                                >
                                    {item.priority}
                                </span>
                            </div>

                            <p className="recommendation-reason">
                                <strong>Why improve:</strong> {item.reason}
                            </p>

                            <p className="recommendation-action">
                                <strong>Action:</strong> {item.action}
                            </p>
                        </div>
                    ))}
                </div>
            </section>
            <button
    className="roadmap-button"
    onClick={() =>
        navigate(`/learning-roadmap/${interviewId}`)
    }
>
    Generate My Learning Roadmap
</button>
            <button
                className="analysis-back-button"
                onClick={() => navigate("/dashboard")}
            >
                Back to Dashboard
            </button>
        </div>
    );
}

export default SkillGapAnalysis;
