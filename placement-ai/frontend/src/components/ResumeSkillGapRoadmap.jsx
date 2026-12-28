import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, CalendarDays, Sparkles } from "lucide-react";
import { apiRequest } from "../services/api";
import "./ResumeSkillGapRoadmap.css";

function SkillList({ title, values, missing = false }) {
    return <section className="resume-roadmap-skill-card">
        <h4>{title}</h4>
        {values?.length
            ? <div className={missing ? "resume-roadmap-tags missing" : "resume-roadmap-tags"}>{values.map((item,index)=><span key={item+index}>{item}</span>)}</div>
            : <p>No skills listed.</p>}
    </section>;
}

function PlanReport({ plan }) {
    if (!plan) return null;
    const analysis = plan.skillAnalysis || {};
    const roadmap = plan.roadmap || {};
    return <div className="resume-roadmap-report">
        <section className="resume-roadmap-summary">
            <div><span className="resume-roadmap-eyebrow">PERSONALIZED LEARNING PLAN</span><h3>{plan.role}{plan.companyName ? " · " + plan.companyName : ""}</h3></div>
            <span className="resume-roadmap-duration"><CalendarDays size={14} /> {plan.durationDays} days</span>
            <p>{analysis.overallSummary}</p>
        </section>
        <div className="resume-roadmap-skill-grid">
            <SkillList title="Skills already evidenced" values={analysis.strongAreas} />
            <SkillList title="Skills to develop or evidence" values={analysis.weakAreas} missing />
        </div>
        {analysis.recommendations?.length > 0 && <section className="resume-roadmap-recommendations">
            <h4>Skill-gap priorities</h4>
            {analysis.recommendations.map((item,index)=><div key={index}><span className={"resume-roadmap-priority " + item.priority.toLowerCase()}>{item.priority}</span><div><b>{item.topic}</b><p>{item.reason}</p><small>{item.action}</small></div></div>)}
        </section>}
        {roadmap.isFallback && <p className="resume-roadmap-fallback">A backup roadmap was generated from your saved resume and job-match evidence because the AI planning service was unavailable.</p>}
        <section className="resume-roadmap-days">
            <h4>Your day-by-day plan</h4>
            {roadmap.learningPlan?.map(day=><article key={day.day}>
                <div className="resume-roadmap-day-heading"><span>DAY {day.day}</span><h5>{day.topic}</h5></div>
                <div><b>Learning objective</b><p>{day.objective}</p></div>
                <div><b>Activities</b><ul>{day.activities?.map((activity,index)=><li key={index}>{activity}</li>)}</ul></div>
                <div><b>Practice task</b><p>{day.practiceTask}</p></div>
            </article>)}
        </section>
        {roadmap.finalAdvice && <section className="resume-roadmap-advice"><h4>Final advice</h4><p>{roadmap.finalAdvice}</p></section>}
    </div>;
}

export default function ResumeSkillGapRoadmap({ resumeId }) {
    const [matches, setMatches] = useState([]);
    const [plans, setPlans] = useState([]);
    const [selectedMatchId, setSelectedMatchId] = useState("");
    const [durationDays, setDurationDays] = useState(14);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            setError("");
            try {
                const [matchData, planData] = await Promise.all([
                    apiRequest("/students/me/resumes/" + resumeId + "/matches", { redirectOn401: false }),
                    apiRequest("/students/me/resumes/" + resumeId + "/learning-roadmaps", { redirectOn401: false })
                ]);
                if (!cancelled) {
                    const nextMatches = matchData.matches || [];
                    setMatches(nextMatches);
                    setPlans(planData.plans || []);
                    setSelectedMatchId(current => nextMatches.some(item => item._id === current) ? current : nextMatches[0]?._id || "");
                }
            } catch (err) {
                if (!cancelled) setError(err.message || "Unable to load resume skill-gap data.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        if (resumeId) load();
        return () => { cancelled = true; };
    }, [resumeId]);

    const visiblePlan = useMemo(
        () => plans.find(item => String(item.jobMatchId) === String(selectedMatchId)) || null,
        [plans, selectedMatchId]
    );
    const selectedMatch = matches.find(item => item._id === selectedMatchId);

    const generate = async () => {
        if (!selectedMatchId) return;
        setGenerating(true);
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/students/me/resumes/" + resumeId + "/learning-roadmaps", {
                method: "POST",
                body: JSON.stringify({ jobMatchId: selectedMatchId, durationDays })
            });
            setPlans(current => [data.plan, ...current].slice(0, 10));
            setMessage("Your resume-based skill-gap analysis and learning roadmap are ready.");
        } catch (err) {
            setError(err.message || "Unable to generate the learning roadmap.");
        } finally {
            setGenerating(false);
        }
    };

    return <section className="resume-roadmap-panel">
        <div className="resume-roadmap-heading"><span><BookOpenCheck size={19} /></span><div><h2>Skill Gap Analysis & Learning Roadmap</h2><p>Use a saved job match to identify skills that are not yet evidenced in your resume and plan practical learning.</p></div></div>
        {loading ? <p className="resume-roadmap-empty">Loading saved job matches…</p> : !matches.length ? <p className="resume-roadmap-empty">First match your resume with a job description. Your skill gaps and learning roadmap will appear here.</p> :
            <>
                <div className="resume-roadmap-controls">
                    <label>Target job match
                        <select value={selectedMatchId} onChange={event=>setSelectedMatchId(event.target.value)}>
                            {matches.map(match=><option key={match._id} value={match._id}>{match.jobTitle || "Job description"}{match.companyName ? " · " + match.companyName : ""} ({match.matchScore}/100)</option>)}
                        </select>
                    </label>
                    <label>Learning duration
                        <select value={durationDays} onChange={event=>setDurationDays(Number(event.target.value))}>
                            <option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option>
                        </select>
                    </label>
                    <button type="button" disabled={!selectedMatch || generating} onClick={generate}><Sparkles size={15} />{generating ? "Generating plan…" : "Analyse gaps & generate roadmap"}</button>
                </div>
                {error && <p className="resume-roadmap-feedback error" role="alert">{error}</p>}
                {message && <p className="resume-roadmap-feedback success" role="status">{message}</p>}
                {visiblePlan ? <PlanReport plan={visiblePlan} /> : <p className="resume-roadmap-empty">No roadmap saved for this job match yet. Select the duration and generate one.</p>}
            </>
        }
    </section>;
}
