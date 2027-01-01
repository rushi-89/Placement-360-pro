import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getInterviewResult } from "../services/interviewService";
import "./InterviewResults.css";
import StudentSidebar from "../components/StudentSidebar";
import { InterviewResultsSkeleton } from "../components/SkeletonLoader";

const average = (items, selector) => {
    const values = items.map(selector).filter(value => Number.isFinite(value));
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
};

const performanceLabel = score => {
    if (score >= 85) return "Excellent";
    if (score >= 70) return "Good";
    if (score >= 55) return "Developing";
    return "Needs improvement";
};

function InterviewResults() {
    const { interviewId } = useParams();
    const navigate = useNavigate();
    const [interview, setInterview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const fetchResults = async () => {
            try {
                const data = await getInterviewResult(interviewId);
                if (active) setInterview(data.interview || data.data || data);
            } catch (err) {
                if (active) setError(err.message || "Failed to load interview results.");
            } finally {
                if (active) setLoading(false);
            }
        };
        fetchResults();
        return () => { active = false; };
    }, [interviewId]);

    const history = interview?.history || [];
    const scores = useMemo(() => {
        const overall = Number(interview?.averageScore) || average(history, item => Number(item?.evaluation?.score));
        const technical = Number(interview?.technicalSkillsScore) || average(history, item => Number(item?.evaluation?.technicalSkillsScore));
        const communication = Number(interview?.communicationScore) || average(history, item => Number(item?.evaluation?.communicationScore ?? item?.evaluation?.communication ?? item?.evaluation?.clarity));
        return { overall: Math.round(overall), technical, communication };
    }, [interview, history]);

    if (loading) return <><StudentSidebar /><div className="results-page"><InterviewResultsSkeleton /></div></>;
    if (error) return <><StudentSidebar /><div className="results-page"><h2>Unable to load results</h2><p>{error}</p></div></>;
    if (!interview) return <><StudentSidebar /><div className="results-page"><h2>No interview results found.</h2></div></>;

    const allStrengths = [...new Set(history.flatMap(item => item?.evaluation?.strengths || []))].slice(0, 6);
    const allGaps = [...new Set(history.flatMap(item => item?.evaluation?.missingConcepts || []))].slice(0, 6);

    return (
        <>
            <StudentSidebar />
            <main className="results-page">
                <header className="results-header">
                    <div>
                        <h1>Interview Results</h1>
                        <p>{interview.role} · {interview.department || interview.studentId?.branch || "Placement interview"}</p>
                    </div>
                    <button type="button" onClick={() => navigate("/dashboard")}>Back to dashboard</button>
                </header>

                {history.length > 0 ? (
                    <section className="results-summary" aria-label="Interview scores">
                        <div className="result-card">
                            <span>Overall performance</span>
                            <h2>{scores.overall}/100</h2>
                            <p>{performanceLabel(scores.overall)}</p>
                        </div>
                        <div className="result-card">
                            <span>Technical skills</span>
                            <h2>{scores.technical}/100</h2>
                            <p>Correctness, understanding and completeness</p>
                        </div>
                        <div className="result-card">
                            <span>Communication</span>
                            <h2>{scores.communication}/100</h2>
                            <p>Clarity, structure and relevance</p>
                        </div>
                    </section>
                ) : interview.voiceSummary ? (
                    <section className="results-details">
                        <div className="result-question-card">
                            <h2>AI Interview Summary</h2>
                            <p>{interview.voiceSummary}</p>
                            <p>Per-question scores are unavailable because the agent did not return structured question-and-answer data.</p>
                        </div>
                    </section>
                ) : null}

                <section className="results-details">
                    <h2>Performance review</h2>
                    <p>Target role: <strong>{interview.role}</strong></p>
                    <p>Skills selected: <strong>{(interview.skills || []).join(", ") || "Not available"}</strong></p>
                    <p>Questions assessed: <strong>{history.length} / {interview.totalQuestions || history.length}</strong></p>
                    <p>Interview status: <strong>{interview.completed ? "Completed" : "Incomplete"}</strong></p>
                    <p className="results-privacy-note">Raw interview transcripts are not retained. Placement-360 stores the completion summary and concise assessment feedback.</p>

                    <div className="result-question-card">
                        <h3>What went well</h3>
                        {allStrengths.length
                            ? <ul>{allStrengths.map((item, index) => <li key={index}>{item}</li>)}</ul>
                            : <p>Complete more answers to identify consistent strengths.</p>}
                    </div>
                    <div className="result-question-card">
                        <h3>Areas to improve</h3>
                        {allGaps.length
                            ? <ul>{allGaps.map((item, index) => <li key={index}>{item}</li>)}</ul>
                            : <p>No major gaps were identified in the saved assessment summaries.</p>}
                    </div>

                    <h2>Skill-wise assessment</h2>
                    {history.length === 0 ? (
                        <p>No score summaries are available for this interview.</p>
                    ) : history.map((item, index) => {
                        const evaluation = item.evaluation || {};
                        const skill = item.topic || evaluation.assessedSkill || `Question ${index + 1}`;
                        return (
                            <article className="result-question-card" key={`${skill}-${index}`}>
                                <h3>{skill}</h3>
                                <p><strong>Overall:</strong> {evaluation.score ?? "—"}/100</p>
                                <p><strong>Technical skills:</strong> {evaluation.technicalSkillsScore ?? "—"}/100</p>
                                <p><strong>Communication:</strong> {evaluation.communicationScore ?? evaluation.communication ?? evaluation.clarity ?? "—"}/100</p>
                                {evaluation.feedback && <p><strong>Feedback:</strong> {evaluation.feedback}</p>}
                                {Array.isArray(evaluation.strengths) && evaluation.strengths.length > 0 && <p><strong>Strengths:</strong> {evaluation.strengths.join(" · ")}</p>}
                                {Array.isArray(evaluation.missingConcepts) && evaluation.missingConcepts.length > 0 && <p><strong>Improve:</strong> {evaluation.missingConcepts.join(" · ")}</p>}
                            </article>
                        );
                    })}
                </section>
            </main>
        </>
    );
}

export default InterviewResults;
