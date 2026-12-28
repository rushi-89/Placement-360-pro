import { Download, Eye, Trash2 } from "lucide-react";
import "./ResumeAnalysisList.css";
import EmptyState from "./ui/EmptyState";

const groups = [
    ["Technical skills", "technicalSkills"],
    ["Programming languages", "programmingLanguages"],
    ["Frameworks & libraries", "frameworksAndLibraries"],
    ["Tools & platforms", "toolsAndPlatforms"],
    ["Domain skills", "domainSkills"],
    ["Soft skills", "softSkills"]
];

const formatDate = value => value
    ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "Date unavailable";

function TagList({ values }) {
    if (!values?.length) return <span className="resume-analysis-muted">Not listed</span>;
    return <div className="resume-analysis-tags">{values.map((value, index) => <span key={value + index}>{value}</span>)}</div>;
}

const readinessLabels = {
    profileCompleteness: "Profile completeness",
    academicFoundation: "Education",
    technicalSkills: "Technical skills",
    projectStrength: "Projects",
    practicalExperience: "Practical experience",
    impactEvidence: "Measurable impact",
    credentials: "Certifications & achievements",
    atsCompatibility: "ATS compatibility"
};

function ReadinessReport({ report }) {
    if (!report) return <p className="resume-readiness-missing">
        This resume version has not been refreshed with placement-readiness scoring yet. Upload the same file again to update its analysis without creating a duplicate version.
    </p>;

    const level = report.score >= 80 ? "strong" : report.score >= 60 ? "developing" : "improve";
    const verdict = { strong: "Strong", developing: "Developing", improve: "Needs improvement" }[level];

    return <section className={"resume-readiness-report resume-readiness-" + level}>
        <div className="resume-readiness-top">
            <div className="resume-readiness-ring" style={{ "--score": report.score }} role="img" aria-label={"Placement readiness score " + report.score + " out of 100"}>
                <span><b>{report.score}</b><small>/100</small></span>
            </div>
            <div className="resume-readiness-breakdown">
                <h4>Placement readiness · {verdict}</h4>
                <p>Weighted resume-evidence assessment. This is not a prediction of placement, interview success or selection.</p>
                {Object.entries(readinessLabels).map(([key, label]) => <div className="resume-readiness-bar" key={key}>
                    <span>{label} <small>{report.weights?.[key] ?? 0}% weight</small></span>
                    <i><em style={{ width: (report.breakdown?.[key] ?? 0) + "%" }} /></i>
                    <b>{report.breakdown?.[key] ?? "—"}</b>
                </div>)}
            </div>
        </div>
        {report.feedback?.length > 0 && <div className="resume-readiness-feedback">
            <h4>Why these scores?</h4>
            {report.feedback.map((item, index) => readinessLabels[item.dimension] ? <p key={item.dimension + index}>
                <b>{readinessLabels[item.dimension]}:</b> {item.detail}
            </p> : null)}
        </div>}
    </section>;
}

const atsLabels = { keywords: "Keywords", experience: "Experience & projects", skills: "Skills", structure: "Structure", readability: "Readability" };

function AtsReport({ ats }) {
    if (!ats) return <p className="ats-missing">Upload this resume again to get its ATS score and suggestions.</p>;
    const level = ats.score >= 75 ? "good" : ats.score >= 50 ? "fair" : "weak";
    const verdict = { good: "Strong", fair: "Needs work", weak: "Weak" }[level];

    return <section className={`ats-report ats-${level}`}>
        <div className="ats-top">
            <div className="ats-ring" style={{ "--score": ats.score }} role="img" aria-label={`ATS score ${ats.score} out of 100`}>
                <span><b>{ats.score}</b><small>/100</small></span>
            </div>
            <div className="ats-bars">
                <h4>ATS score · {verdict}</h4>
                {Object.entries(atsLabels).map(([key, label]) => <div className="ats-bar" key={key}>
                    <span>{label}</span><i><em style={{ width: `${ats.breakdown?.[key] || 0}%` }} /></i><b>{ats.breakdown?.[key] ?? "—"}</b>
                </div>)}
            </div>
        </div>
        {ats.suggestions?.length > 0 && <>
            <h4>How to improve your score</h4>
            <ul className="ats-suggestions">
                {ats.suggestions.map((item, index) => <li key={index}>
                    <span className={`ats-priority ${String(item.priority).toLowerCase()}`}>{item.priority}</span>
                    <div><b>{item.title}</b><p>{item.detail}</p></div>
                </li>)}
            </ul>
        </>}
        <p className="ats-note">This is an AI estimate. Real applicant tracking systems differ between companies.</p>
    </section>;
}

export default function ResumeAnalysisList({
    resumes = [],
    activeResumeId,
    onActivate,
    activatingId,
    onDelete,
    deleting = false,
    onDeleteArchived,
    deletingArchivedId,
    onPreview,
    onDownload,
    fileActionId,
    emptyMessage = "No resume has been analysed yet."
}) {
    if (!resumes.length) return <EmptyState icon="▤" title={emptyMessage} description="Analysed resumes and their extracted skills appear here." />;

    return <div className="resume-analysis-list">
        {resumes.map(resume => {
            const isCurrent = activeResumeId
                ? String(resume._id) === String(activeResumeId)
                : Boolean(resume.isCurrent);
            const analysis = resume.analysis || {};
            const skillGroups = analysis.skillGroups || {};
            return <article className="resume-analysis-card" key={resume._id}>
                <div className="resume-analysis-card-head">
                    <div className="resume-analysis-file-icon">CV</div>
                    <div className="resume-analysis-file-copy">
                        <strong>{resume.originalName || "Student resume"}</strong>
                        <small>Uploaded {formatDate(resume.createdAt)}</small>
                    </div>
                    <span className={isCurrent ? "resume-analysis-current" : "resume-analysis-version"}>
                        {isCurrent ? "Active resume" : "Previous version"}
                    </span>
                </div>

                {resume.status === "failed" ? (
                    <p className="resume-analysis-failed">Analysis could not be completed: {resume.errorMessage || "Please upload a readable PDF, DOCX or TXT file."}</p>
                ) : (
                    <>
                        <ReadinessReport report={analysis.resumeReadiness} />
                        <AtsReport ats={analysis.ats} />
                        {analysis.profileSummary && <p className="resume-analysis-summary">{analysis.profileSummary}</p>}

                        {analysis.targetRoles?.length > 0 && <section className="resume-analysis-section">
                            <h4>Suggested target roles</h4><TagList values={analysis.targetRoles} />
                        </section>}

                        <section className="resume-analysis-section">
                            <h4>Extracted skills</h4>
                            <div className="resume-analysis-skill-groups">
                                {groups.map(([label, key]) => skillGroups[key]?.length > 0 ? <div key={key}>
                                    <small>{label}</small><TagList values={skillGroups[key]} />
                                </div> : null)}
                            </div>
                        </section>

                        {analysis.workExperience?.length > 0 && <section className="resume-analysis-section">
                            <h4>Experience & internships</h4>
                            <div className="resume-analysis-detail-list">{analysis.workExperience.map((item, index) => <div key={index}>
                                <b>{item.role || "Role not specified"}{item.organization ? " · " + item.organization : ""}</b>
                                {item.duration && <small>{item.duration}</small>}
                                {item.description && <p>{item.description}</p>}
                                {item.skills?.length > 0 && <TagList values={item.skills} />}
                            </div>)}</div>
                        </section>}

                        {analysis.projects?.length > 0 && <section className="resume-analysis-section">
                            <h4>Projects</h4>
                            <div className="resume-analysis-detail-list">{analysis.projects.map((item, index) => <div key={index}>
                                <b>{item.name || "Project"}</b>
                                {item.description && <p>{item.description}</p>}
                                {item.technologies?.length > 0 && <TagList values={item.technologies} />}
                                {item.outcomes && <small>Outcome: {item.outcomes}</small>}
                                {item.link && <small>{item.link}</small>}
                            </div>)}</div>
                        </section>}

                        {analysis.education?.length > 0 && <section className="resume-analysis-section">
                            <h4>Education</h4>
                            <div className="resume-analysis-detail-list">{analysis.education.map((item, index) => <div key={index}>
                                <b>{item.qualification || "Qualification not specified"}</b>
                                <p>{[item.institution, item.graduationYear, item.result].filter(Boolean).join(" · ")}</p>
                            </div>)}</div>
                        </section>}

                        {analysis.certifications?.length > 0 && <section className="resume-analysis-section">
                            <h4>Certifications</h4>
                            <TagList values={analysis.certifications.map(item => [item.name, item.issuer, item.year].filter(Boolean).join(" · "))} />
                        </section>}

                        {analysis.achievements?.length > 0 && <section className="resume-analysis-section">
                            <h4>Achievements</h4><TagList values={analysis.achievements} />
                        </section>}

                        {(analysis.strengths?.length > 0 || analysis.improvementAreas?.length > 0) && <section className="resume-analysis-section resume-analysis-insights">
                            {analysis.strengths?.length > 0 && <div><h4>Resume strengths</h4><TagList values={analysis.strengths} /></div>}
                            {analysis.improvementAreas?.length > 0 && <div><h4>Areas to strengthen</h4><TagList values={analysis.improvementAreas} /></div>}
                        </section>}

                        {analysis.learningPriorities?.length > 0 && <section className="resume-analysis-section">
                            <h4>Suggested preparation</h4>
                            <div className="resume-analysis-detail-list">{analysis.learningPriorities.map((item, index) => <div key={index}>
                                <b>{item.skill}</b>
                                {item.reason && <p>{item.reason}</p>}
                                {item.suggestedPractice && <small>Practice: {item.suggestedPractice}</small>}
                            </div>)}</div>
                        </section>}
                    </>
                )}


                {resume.status === "analyzed" && (onPreview || onDownload) && <div className="resume-analysis-actions resume-analysis-file-actions">
                    {(resume.mimeType === "application/pdf" || resume.mimeType === "text/plain") && onPreview && <button
                        type="button"
                        onClick={() => onPreview(resume)}
                        disabled={Boolean(fileActionId)}
                    >
                        <Eye size={15} />
                        {fileActionId === `${resume._id}:preview` ? "Opening…" : "Preview"}
                    </button>}
                    {onDownload && <button
                        type="button"
                        onClick={() => onDownload(resume)}
                        disabled={Boolean(fileActionId)}
                    >
                        <Download size={15} />
                        {fileActionId === `${resume._id}:download` ? "Preparing…" : "Download"}
                    </button>}
                </div>}

                {isCurrent && onDelete && <div className="resume-analysis-actions">
                    <button
                        type="button"
                        className="resume-analysis-delete"
                        onClick={onDelete}
                        disabled={deleting}
                    >
                        <Trash2 size={15} />
                        {deleting ? "Deleting…" : "Delete active resume"}
                    </button>
                </div>}

                {!isCurrent && onActivate && resume.status === "analyzed" && <div className="resume-analysis-actions resume-analysis-history-actions">
                    <button type="button" onClick={() => onActivate(resume._id)} disabled={Boolean(activatingId) || Boolean(deletingArchivedId)}>
                        {activatingId === resume._id ? "Switching…" : "Use this resume for preparation"}
                    </button>
                    {onDeleteArchived && <button
                        type="button"
                        className="resume-analysis-delete"
                        onClick={() => onDeleteArchived(resume)}
                        disabled={Boolean(activatingId) || deletingArchivedId === resume._id}
                    >
                        <Trash2 size={15} />
                        {deletingArchivedId === resume._id ? "Deleting…" : "Delete archived version"}
                    </button>}
                </div>}
            </article>;
        })}
    </div>;
}
