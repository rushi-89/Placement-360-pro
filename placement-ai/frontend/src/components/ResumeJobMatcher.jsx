import { useEffect, useState } from "react";
import { BriefcaseBusiness, Sparkles } from "lucide-react";
import { apiRequest } from "../services/api";
import "./ResumeJobMatcher.css";

const dimensionLabels = {
    skillsAlignment: "Skills alignment",
    experienceRelevance: "Experience relevance",
    projectRelevance: "Project relevance",
    educationAlignment: "Education alignment",
    evidenceStrength: "Resume evidence"
};

function JobMatchReport({ match }) {
    const level = match.matchScore >= 80 ? "strong" : match.matchScore >= 60 ? "partial" : "low";
    const verdict = { strong: "Strong match", partial: "Partial match", low: "Needs work" }[level];
    return <article className="resume-job-match-report">
        <div className="resume-job-match-score-row">
            <div className={"resume-job-match-score resume-job-match-score-" + level}>
                <strong>{match.matchScore}</strong><span>/100</span>
            </div>
            <div className="resume-job-match-summary">
                <span className="resume-job-match-kicker">RESUME-TO-ROLE MATCH</span>
                <h3>{match.jobTitle || "Job description"}{match.companyName ? " · " + match.companyName : ""}</h3>
                <p>{verdict} · {match.summary}</p>
            </div>
        </div>
        <div className="resume-job-match-breakdown">
            <h4>Match breakdown</h4>
            {Object.entries(dimensionLabels).map(([key, label]) => <div className="resume-job-match-dimension" key={key}>
                <span>{label} <small>{match.weights?.[key] ?? 0}%</small></span>
                <i><em style={{ width: (match.breakdown?.[key] ?? 0) + "%" }} /></i>
                <b>{match.breakdown?.[key] ?? "—"}</b>
            </div>)}
        </div>
        <div className="resume-job-match-skill-columns">
            <section><h4>Matched required skills</h4>
                {match.matchedRequiredSkills?.length ? <div className="resume-job-match-tags">{match.matchedRequiredSkills.map((item,index)=><span key={item+index}>{item}</span>)}</div> : <p className="resume-job-match-empty">No required skills were confidently matched.</p>}
            </section>
            <section><h4>Required skills not evidenced</h4>
                {match.missingRequiredSkills?.length ? <div className="resume-job-match-tags resume-job-match-tags-missing">{match.missingRequiredSkills.map((item,index)=><span key={item+index}>{item}</span>)}</div> : <p className="resume-job-match-empty">No missing required skills identified.</p>}
            </section>
            <section><h4>Matched preferred skills</h4>
                {match.matchedPreferredSkills?.length ? <div className="resume-job-match-tags">{match.matchedPreferredSkills.map((item,index)=><span key={item+index}>{item}</span>)}</div> : <p className="resume-job-match-empty">No preferred skills were confidently matched.</p>}
            </section>
            <section><h4>Preferred skills not evidenced</h4>
                {match.missingPreferredSkills?.length ? <div className="resume-job-match-tags resume-job-match-tags-missing">{match.missingPreferredSkills.map((item,index)=><span key={item+index}>{item}</span>)}</div> : <p className="resume-job-match-empty">No missing preferred skills identified.</p>}
            </section>
        </div>
        {match.relevantEvidence?.length > 0 && <section className="resume-job-match-evidence">
            <h4>Evidence from your resume</h4>
            {match.relevantEvidence.map((item,index)=><div key={index}><span>{item.source}</span><div><b>{item.requirement}</b><p>{item.evidence}</p></div></div>)}
        </section>}
        {match.recommendations?.length > 0 && <section className="resume-job-match-recommendations">
            <h4>How to improve your match</h4>
            {match.recommendations.map((item,index)=><div key={index}><span className={"resume-job-match-priority " + item.priority.toLowerCase()}>{item.priority}</span><div><b>{item.title}</b><p>{item.detail}</p></div></div>)}
        </section>}
        <p className="resume-job-match-disclaimer">This score estimates how closely the evidence in this resume aligns with the supplied job description. It is not a hiring or selection prediction.</p>
    </article>;
}

export default function ResumeJobMatcher({ resumeId }) {
    const [jobTitle, setJobTitle] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [jobDescription, setJobDescription] = useState("");
    const [matches, setMatches] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [matching, setMatching] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        const loadMatches = async () => {
            setLoadingHistory(true);
            setError("");
            try {
                const data = await apiRequest("/students/me/resumes/" + resumeId + "/matches", { redirectOn401: false });
                if (!cancelled) setMatches(data.matches || []);
            } catch (err) {
                if (!cancelled) setError(err.message || "Unable to load previous job matches.");
            } finally {
                if (!cancelled) setLoadingHistory(false);
            }
        };
        if (resumeId) loadMatches();
        return () => { cancelled = true; };
    }, [resumeId]);

    const handleSubmit = async event => {
        event.preventDefault();
        setError("");
        setMessage("");
        if (jobDescription.trim().length < 100) {
            setError("Paste a job description with at least 100 characters.");
            return;
        }
        setMatching(true);
        try {
            const data = await apiRequest("/students/me/resumes/" + resumeId + "/matches", {
                method: "POST",
                body: JSON.stringify({ jobTitle, companyName, jobDescription })
            });
            setMatches(current => [data.match, ...current.filter(item => item._id !== data.match._id)].slice(0, 10));
            setMessage(data.cached ? "Showing your saved match for this same job description." : "Job description matched with your active resume.");
        } catch (err) {
            setError(err.message || "Unable to match this resume with the job description.");
        } finally {
            setMatching(false);
        }
    };

    return <section className="resume-job-match-panel">
        <div className="resume-job-match-heading">
            <span><BriefcaseBusiness size={19} /></span>
            <div><h2>Match a job description</h2><p>Compare your active resume with a specific role and see which requirements are supported by your experience.</p></div>
        </div>
        <form className="resume-job-match-form" onSubmit={handleSubmit}>
            <div className="resume-job-match-fields">
                <label>Job title <input value={jobTitle} onChange={event=>setJobTitle(event.target.value)} maxLength={120} placeholder="e.g. Graduate Software Engineer" /></label>
                <label>Company <input value={companyName} onChange={event=>setCompanyName(event.target.value)} maxLength={120} placeholder="e.g. Company name (optional)" /></label>
            </div>
            <label className="resume-job-match-description">Job description
                <textarea value={jobDescription} onChange={event=>setJobDescription(event.target.value)} maxLength={20000} rows={8} placeholder="Paste the job description here, including responsibilities and required/preferred skills…" />
                <small>{jobDescription.length.toLocaleString("en-IN")} / 20,000 characters · Minimum 100 characters</small>
            </label>
            <button type="submit" disabled={matching || jobDescription.trim().length < 100}><Sparkles size={16} />{matching ? "Matching your resume…" : "Analyse job match"}</button>
        </form>
        {error && <p className="resume-job-match-feedback error" role="alert">{error}</p>}
        {message && <p className="resume-job-match-feedback success" role="status">{message}</p>}
        <div className="resume-job-match-history">
            <div className="resume-job-match-history-heading"><h3>Recent job matches</h3><span>{matches.length} saved</span></div>
            {loadingHistory ? <p className="resume-job-match-empty">Loading match history…</p> : !matches.length ? <p className="resume-job-match-empty">No job descriptions matched yet. Paste a role above to get started.</p> : matches.map((match,index)=><details className="resume-job-match-history-item" key={match._id} open={index===0}>
                <summary><span>{match.jobTitle || "Job description"}{match.companyName ? " · " + match.companyName : ""}</span><b>{match.matchScore}/100</b></summary>
                <JobMatchReport match={match} />
            </details>)}
        </div>
        <p className="resume-job-match-privacy">For privacy, the full job description is not saved. Placement-360 stores the match report and a hash used to recognise an identical description.</p>
    </section>;
}
