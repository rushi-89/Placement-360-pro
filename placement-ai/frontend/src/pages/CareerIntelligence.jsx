import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRight, BriefcaseBusiness, CheckCircle2, CircleAlert, GraduationCap, RefreshCw, Sparkles, Target, TrendingUp } from "lucide-react";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./CareerIntelligence.css";

const percent = value => value == null ? "—" : `${Math.round(value)}%`;
const dateLabel = value => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not provided";

export default function CareerIntelligence() {
    const [data, setData] = useState(null);
    const [selectedRole, setSelectedRole] = useState("");
    const [loading, setLoading] = useState(true);
    const [savingRole, setSavingRole] = useState(false);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await apiRequest("/mentor/intelligence");
            setData(result.intelligence);
            setSelectedRole(result.intelligence?.targetRole || "");
        } catch (err) {
            setError(err.message || "Unable to load your career intelligence.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const changeRole = async role => {
        if (!role || role === selectedRole || savingRole) return;
        setSelectedRole(role);
        setSavingRole(true);
        setError("");
        try {
            await apiRequest("/mentor/target-role", { method: "PATCH", body: JSON.stringify({ targetRole: role }) });
            const result = await apiRequest("/mentor/intelligence");
            setData(result.intelligence);
            setSelectedRole(result.intelligence?.targetRole || role);
        } catch (err) {
            setError(err.message || "Unable to update your target role.");
            setSelectedRole(data?.targetRole || "");
        } finally {
            setSavingRole(false);
        }
    };

    const readiness = data?.readiness;
    const opportunities = data?.opportunities;
    const opportunityList = [
        ...(opportunities?.eligible || []),
        ...(opportunities?.skillGaps || []),
        ...(opportunities?.needsProfileCheck || []),
        ...(opportunities?.notEligible || [])
    ].slice(0, 8);

    return <><StudentSidebar /><main className="ci-page">
        <div className="ci-wrap">
            <header className="ci-header">
                <div>
                    <span className="ci-eyebrow"><Sparkles size={14} /> PERSONAL CAREER ANALYSIS</span>
                    <h1>Career Intelligence</h1>
                    <p>Understand your strengths, identify skill gaps and find placement opportunities that fit your profile.</p>
                </div>
                <button className="ci-refresh" type="button" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "ci-spin" : ""} /> Refresh analysis</button>
            </header>

            {error && <div className="ci-error" role="alert">{error}</div>}
            {loading ? <div className="ci-loading"><RefreshCw className="ci-spin" size={22} /> Analysing your Placement-360 profile…</div> : data && <>
                <section className="ci-role-panel">
                    <div className="ci-role-icon"><Target size={22} /></div>
                    <div className="ci-role-copy"><span>YOUR TARGET CAREER</span><h2>Choose the role you're preparing for</h2><p>Your skill gaps and readiness assessment update when you change this role.</p></div>
                    <select value={selectedRole} onChange={event => changeRole(event.target.value)} disabled={savingRole}>
                        {(data.availableRoles || []).map(role => <option key={role} value={role}>{role}</option>)}
                    </select>
                    {savingRole && <span className="ci-saving">Updating…</span>}
                </section>

                <section className="ci-overview-grid">
                    <article className="ci-score-card">
                        <div className="ci-card-title"><Activity size={17} /> Placement readiness</div>
                        <div className="ci-score-main">
                            <div className="ci-score-ring" style={{ "--score": readiness?.score ?? 0 }}>
                                <strong>{readiness?.score == null ? "—" : readiness.score}</strong><span>/100</span>
                            </div>
                            <div><h3>{readiness?.score == null ? "More evidence needed" : readiness.score >= 80 ? "Strong preparation" : readiness.score >= 60 ? "Building readiness" : "Needs focused practice"}</h3><p>{readiness?.explanation}</p></div>
                        </div>
                        <small>Confidence: {readiness?.confidence || "limited"} · This is a preparation indicator, not a placement probability.</small>
                    </article>
                    <article className="ci-summary-card">
                        <div className="ci-card-title"><BriefcaseBusiness size={17} /> Placement opportunities</div>
                        <div className="ci-opportunity-counts">
                            <div><strong>{opportunities?.eligible?.length || 0}</strong><span>Eligible</span></div>
                            <div><strong>{opportunities?.skillGaps?.length || 0}</strong><span>Skill gaps</span></div>
                            <div><strong>{opportunities?.needsProfileCheck?.length || 0}</strong><span>Check profile</span></div>
                        </div>
                        <p>Based on currently open drives and the eligibility details available in your profile.</p>
                    </article>
                </section>

                <section className="ci-section">
                    <div className="ci-section-heading"><div><span>YOUR CURRENT EVIDENCE</span><h2>Readiness breakdown</h2></div><span className="ci-role-label">{readiness?.targetRole}</span></div>
                    <div className="ci-dimensions">
                        {(readiness?.dimensions || []).map(item => <article className="ci-dimension" key={item.key}>
                            <div className="ci-dimension-top"><b>{item.label}</b><strong>{percent(item.value)}</strong></div>
                            <div className="ci-track"><span style={{ width: item.value == null ? "0%" : `${item.value}%` }} /></div>
                            <p>{item.detail}</p>
                        </article>)}
                    </div>
                </section>

                <section className="ci-two-col">
                    <div className="ci-section ci-skill-card">
                        <div className="ci-section-heading"><div><span>ROLE REQUIREMENTS</span><h2>Skills to strengthen</h2></div><TrendingUp size={19} /></div>
                        {readiness?.matchedSkills?.length ? <div className="ci-chip-list">{readiness.matchedSkills.map(skill => <span className="ci-chip matched" key={skill}><CheckCircle2 size={13} />{skill}</span>)}</div> : <p className="ci-empty">No matching skills have been found yet. Add skills to your profile or analyse your resume.</p>}
                        {readiness?.missingSkills?.length ? <><h3 className="ci-subtitle">Recommended skills to build</h3><div className="ci-chip-list">{readiness.missingSkills.map(skill => <span className="ci-chip missing" key={skill}><CircleAlert size={13} />{skill}</span>)}</div></> : <p className="ci-success-note">Your profile currently covers all suggested skills for this role.</p>}
                    </div>
                    <div className="ci-section ci-role-card">
                        <div className="ci-section-heading"><div><span>BASED ON YOUR SKILLS</span><h2>Other role matches</h2></div></div>
                        {(data.recommendedRoles || []).map(role => <button className={role.title === selectedRole ? "ci-role-match active" : "ci-role-match"} key={role.title} type="button" onClick={() => changeRole(role.title)}>
                            <span><b>{role.title}</b><small>{role.matchedSkills.length} matching skills · {role.missingSkills.length} to build</small></span><strong>{role.matchScore}%</strong><ArrowRight size={16} />
                        </button>)}
                    </div>
                </section>

                <section className="ci-section">
                    <div className="ci-section-heading"><div><span>OPEN PLACEMENT DRIVES</span><h2>Opportunity matching</h2></div><GraduationCap size={20} /></div>
                    {opportunityList.length ? <div className="ci-opportunities">{opportunityList.map((item,index) => <article className="ci-opportunity" key={`${item.company}-${item.role}-${index}`}>
                        <div className="ci-company-mark">{(item.company || "C").slice(0,1).toUpperCase()}</div>
                        <div className="ci-company-info"><b>{item.company}</b><span>{item.role} · {item.location || "Location not specified"}</span><small>Deadline: {dateLabel(item.applicationDeadline)}</small>{item.missingSkills?.length > 0 && <small>Skill gaps: {item.missingSkills.join(", ")}</small>}{item.unknownRequirements?.length > 0 && <small>Profile details needed: {item.unknownRequirements.join(", ")}</small>}</div>
                        <span className={`ci-status ${item.status}`}>{item.status === "eligible" ? "Eligible" : item.status === "skill_gaps" ? "Skill gaps" : item.status === "needs_profile_check" ? "Check profile" : "Not eligible"}</span>
                    </article>)}</div> : <p className="ci-empty">No currently open placement drives were found. Check the Placement Drives section for updates.</p>}
                    <p className="ci-footnote">Eligibility is evaluated against the drive's published criteria. Missing profile information is shown as a check-needed status rather than assumed eligibility.</p>
                </section>

                <section className="ci-next-panel">
                    <div><span>NEXT ACTIONS</span><h2>Build toward {readiness?.targetRole}</h2><p>Focus on the highest-impact gaps identified from your current profile.</p></div>
                    <div className="ci-next-list">{(data.nextSteps || []).length ? data.nextSteps.map((step,index) => <div key={step.title}><span>{index+1}</span><p><b>{step.title}</b><small>{step.detail}</small></p></div>) : <p>Your current profile has no outstanding skill gaps for the suggested role. Keep practising and refreshing your evidence.</p>}</div>
                </section>
                <p className="ci-generated">Analysis refreshed {dateLabel(data.generatedAt)} · Recommendations are based on currently available profile data.</p>
            </>}
        </div>
    </main></>;
}
