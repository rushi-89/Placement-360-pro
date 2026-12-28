const cleanText = (value, limit = 700) => String(value ?? "").trim().slice(0, limit);
const cleanList = (values, limit = 20) => Array.isArray(values)
    ? [...new Set(values.map(value => cleanText(value, 100)).filter(Boolean))].slice(0, limit)
    : [];
function cleanRecords(values, fields, limit) {
    if (!Array.isArray(values)) return [];
    return values.slice(0, limit).map(item => {
        const record = {};
        for (const field of fields) {
            const value = item?.[field];
            record[field] = Array.isArray(value) ? cleanList(value, 10) : cleanText(value, field === "description" ? 600 : 180);
        }
        return record;
    }).filter(item => Object.values(item).some(value => Array.isArray(value) ? value.length > 0 : Boolean(value)));
}
export function buildResumeInterviewContext(analysis) {
    if (!analysis || typeof analysis !== "object") return null;
    const groups = analysis.skillGroups || {};
    const context = {
        profileSummary: cleanText(analysis.profileSummary, 800),
        targetRoles: cleanList(analysis.targetRoles, 8),
        skills: cleanList(Object.values(groups).flat(), 30),
        projects: cleanRecords(analysis.projects, ["name", "description", "technologies", "outcomes"], 4),
        experience: cleanRecords(analysis.workExperience, ["role", "organization", "duration", "description", "skills"], 3),
        education: cleanRecords(analysis.education, ["qualification", "institution", "graduationYear", "result"], 3),
        certifications: cleanRecords(analysis.certifications, ["name", "issuer", "year"], 5)
    };
    const hasEvidence = Boolean(context.profileSummary || context.skills.length || context.projects.length ||
        context.experience.length || context.education.length || context.certifications.length);
    return hasEvidence ? context : null;
}
export function hasResumeInterviewEvidence(context) {
    return Boolean(context && (context.projects?.length || context.experience?.length || context.skills?.length ||
        context.education?.length || context.certifications?.length || context.profileSummary));
}
export function getResumeQuestionFocus(context, questionNumber = 1) {
    if (!hasResumeInterviewEvidence(context)) return "skill";
    return Number(questionNumber) % 2 === 1 ? "resume" : "skill";
}
