export const RESUME_READINESS_WEIGHTS = Object.freeze({
    profileCompleteness: 10,
    academicFoundation: 10,
    technicalSkills: 15,
    projectStrength: 20,
    practicalExperience: 10,
    impactEvidence: 15,
    credentials: 5,
    atsCompatibility: 15
});

export const RESUME_READINESS_KEYS = Object.freeze(Object.keys(RESUME_READINESS_WEIGHTS));

export const RESUME_READINESS_LABELS = Object.freeze({
    profileCompleteness: "Profile completeness",
    academicFoundation: "Education",
    technicalSkills: "Technical skills",
    projectStrength: "Projects",
    practicalExperience: "Practical experience",
    impactEvidence: "Measurable impact",
    credentials: "Certifications & achievements",
    atsCompatibility: "ATS compatibility"
});

// The backend owns the weighted total so the same breakdown always produces the same score.
export function normalizeResumeReadiness(raw) {
    if (!raw || !RESUME_READINESS_KEYS.every(key => Number.isFinite(raw[key]))) {
        return null;
    }

    const breakdown = Object.fromEntries(RESUME_READINESS_KEYS.map(key => [
        key,
        Math.round(Math.min(100, Math.max(0, raw[key])))
    ]));

    const score = Math.round(RESUME_READINESS_KEYS.reduce(
        (total, key) => total + breakdown[key] * RESUME_READINESS_WEIGHTS[key],
        0
    ) / 100);

    const allowedKeys = new Set(RESUME_READINESS_KEYS);
    const feedback = Array.isArray(raw.feedback)
        ? raw.feedback
            .filter(item => allowedKeys.has(item?.dimension))
            .map(item => ({
                dimension: item.dimension,
                detail: String(item?.detail || "").trim().slice(0, 600)
            }))
            .filter(item => item.detail)
            .slice(0, RESUME_READINESS_KEYS.length)
        : [];

    return {
        score,
        breakdown,
        weights: { ...RESUME_READINESS_WEIGHTS },
        feedback
    };
}
