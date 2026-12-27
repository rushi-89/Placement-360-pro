
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { analyzeInterview } from "../services/interviewService";
import "./SkillGapAnalysis.css";
import StudentSidebar from "../components/StudentSidebar";
import { SkillGapSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/ui/EmptyState";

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
                <SkillGapSkeleton />
            </div></>
        );
    }

    if (error || !analysis) {
        return (
            <><StudentSidebar /><div className="skill-analysis-page">
                <EmptyState
                    icon="◎"
                    title={error ? "Analysis failed" : "No analysis yet"}
                    description={error || "Complete a mock interview to get your skill gap analysis."}
                    action={<button type="button" className="p360-button" onClick={() => navigate("/interview-history")}>Back to interview history</button>}
                />
            </div></>
        );
    }

    return (
        <><StudentSidebar /><div className="skill-analysis-page">
            <header className="analysis-header">
                <div>
                    <h1>Skill Gap Analysis</h1>
                    <p>Understand your strengths and improve your weaknesses.</p>
                </div>
            </header>

            <section className="analysis-summary">
                <h2>Overall Performance</h2>
                <p>{analysis.overallSummary}</p>
            </section>

            <div className="analysis-areas">
                <section className="analysis-card strong-card">
                    <h2>Strong Areas</h2>

                    {!analysis.strongAreas?.length && <p className="p360-inline-empty">No strong areas identified yet.</p>}
                    {analysis.strongAreas?.map((area, index) => (
                        <div className="analysis-item" key={index}>
                            <span>✓</span>
                            {area}
                        </div>
                    ))}
                </section>

                <section className="analysis-card weak-card">
                    <h2>Areas to Improve</h2>

                    {!analysis.weakAreas?.length && <p className="p360-inline-empty">No weak areas identified.</p>}
                    {analysis.weakAreas?.map((area, index) => (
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
                    {!analysis.recommendations?.length && <p className="p360-inline-empty">No recommendations for this interview.</p>}
                    {analysis.recommendations?.map((item, index) => (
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
        </div></>
    );
}

export default SkillGapAnalysis;
