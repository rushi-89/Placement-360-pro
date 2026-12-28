export const JOB_MATCH_WEIGHTS = Object.freeze({
    skillsAlignment: 40,
    experienceRelevance: 20,
    projectRelevance: 20,
    educationAlignment: 10,
    evidenceStrength: 10
});

export const JOB_MATCH_KEYS = Object.freeze(Object.keys(JOB_MATCH_WEIGHTS));

export function normalizeJobMatch(raw) {
    if (!raw || !JOB_MATCH_KEYS.every(key => Number.isFinite(raw[key]))) return null;

    const breakdown = Object.fromEntries(JOB_MATCH_KEYS.map(key => [
        key, Math.round(Math.min(100, Math.max(0, raw[key])))
    ]));
    const matchScore = Math.round(JOB_MATCH_KEYS.reduce(
        (sum, key) => sum + breakdown[key] * JOB_MATCH_WEIGHTS[key],
        0
    ) / 100);

    const cleanList = values => Array.isArray(values)
        ? [...new Set(values.map(value => String(value || "").trim().slice(0, 160)).filter(Boolean))].slice(0, 30)
        : [];
    const relevantEvidence = Array.isArray(raw.relevantEvidence)
        ? raw.relevantEvidence.slice(0, 12).map(item => ({
            requirement: String(item?.requirement || "").trim().slice(0, 300),
            evidence: String(item?.evidence || "").trim().slice(0, 700),
            source: ["skill", "project", "experience", "education", "certification", "profile", "other"].includes(item?.source) ? item.source : "other"
        })).filter(item => item.requirement && item.evidence)
        : [];
    const recommendations = Array.isArray(raw.recommendations)
        ? raw.recommendations.slice(0, 8).map(item => ({
            priority: ["High", "Medium", "Low"].includes(item?.priority) ? item.priority : "Medium",
            title: String(item?.title || "").trim().slice(0, 140),
            detail: String(item?.detail || "").trim().slice(0, 700)
        })).filter(item => item.title && item.detail)
        : [];

    return {
        matchScore,
        breakdown,
        weights: { ...JOB_MATCH_WEIGHTS },
        summary: String(raw.summary || "").trim().slice(0, 1200),
        matchedRequiredSkills: cleanList(raw.matchedRequiredSkills),
        missingRequiredSkills: cleanList(raw.missingRequiredSkills),
        matchedPreferredSkills: cleanList(raw.matchedPreferredSkills),
        missingPreferredSkills: cleanList(raw.missingPreferredSkills),
        relevantEvidence,
        recommendations
    };
}
