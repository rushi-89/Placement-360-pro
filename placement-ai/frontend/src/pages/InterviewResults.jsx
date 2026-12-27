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

function VoiceAssessment({ assessment }) {
    const areas = [
        ["Skills", assessment.skillsScore],
        ["Performance", assessment.performanceScore],
        ["Communication", assessment.communicationScore]
    ];

    return (
        <>
            <h2>Score Breakdown</h2>
            {areas.map(([label, value]) => (
                <div className="score-row" key={label}>
                    <span>{label}</span>
                    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${value}%` }} /></div>
                    <strong>{value}/100</strong>
                </div>
            ))}
            <p>{assessment.summary}</p>
            {[["Strengths", assessment.strengths], ["What to improve", assessment.improvements]].map(([title, items]) => items?.length > 0 && (
                <div className="result-question-card" key={title}><h3>{title}</h3><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></div>
            ))}
            {assessment.skills?.map(item => (
                <div className="result-question-card" key={item.skill}><h3>{item.skill} · {item.score}/100</h3><p>{item.feedback}</p></div>
            ))}
        </>
    );
}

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

<<<<<<< Updated upstream
    const allStrengths = [...new Set(history.flatMap(item => item?.evaluation?.strengths || []))].slice(0, 6);
    const allGaps = [...new Set(history.flatMap(item => item?.evaluation?.missingConcepts || []))].slice(0, 6);
=======
    const history = interview.history || [];

    const score = interview.averageScore || 0;
    const assessment = interview.assessment;
>>>>>>> Stashed changes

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

                <section className="results-details">
                    <h2>Performance review</h2>
                    <p>Target role: <strong>{interview.role}</strong></p>
                    <p>Skills selected: <strong>{(interview.skills || []).join(", ") || "Not available"}</strong></p>
                    <p>Questions assessed: <strong>{history.length} / {interview.totalQuestions || history.length}</strong></p>
                    <p>Interview status: <strong>{interview.completed ? "Completed" : "Incomplete"}</strong></p>
                    <p className="results-privacy-note">Your interview conversation is not included in these results. Only assessment scores and concise feedback are retained.</p>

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

<<<<<<< Updated upstream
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
=======
                <div className="result-card">
                    <span>Questions Attempted</span>
                    <h2>{assessment ? assessment.questionsAnswered : history.length}</h2>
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

                {assessment ? <VoiceAssessment assessment={assessment} /> : <>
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
                </>}

            </section>

        </div></>
>>>>>>> Stashed changes
    );
}

export default InterviewResults;
