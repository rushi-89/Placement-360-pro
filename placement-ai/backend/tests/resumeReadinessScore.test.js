import assert from "node:assert/strict";
import test from "node:test";
import {
    normalizeResumeReadiness,
    RESUME_READINESS_WEIGHTS
} from "../utils/resumeReadinessScore.js";

const validDimensions = {
    profileCompleteness: 100,
    academicFoundation: 80,
    technicalSkills: 60,
    projectStrength: 40,
    practicalExperience: 0,
    impactEvidence: 100,
    credentials: 50,
    atsCompatibility: 80,
    feedback: [{ dimension: "projectStrength", detail: "Describe your contribution and the project outcome." }]
};

test("calculates a weighted placement-readiness score on the backend", () => {
    const result = normalizeResumeReadiness(validDimensions);
    assert.equal(result.score, 65);
    assert.deepEqual(result.weights, RESUME_READINESS_WEIGHTS);
    assert.equal(result.breakdown.projectStrength, 40);
});

test("clamps AI dimension values to the 0–100 range", () => {
    const result = normalizeResumeReadiness({
        ...validDimensions,
        technicalSkills: 140,
        profileCompleteness: -5
    });
    assert.equal(result.breakdown.technicalSkills, 100);
    assert.equal(result.breakdown.profileCompleteness, 0);
});

test("rejects an incomplete score instead of calculating from missing dimensions", () => {
    const incomplete = { ...validDimensions };
    delete incomplete.impactEvidence;
    assert.equal(normalizeResumeReadiness(incomplete), null);
});

test("removes feedback for dimensions outside the score", () => {
    const result = normalizeResumeReadiness({
        ...validDimensions,
        feedback: [
            { dimension: "unknownMetric", detail: "Ignore this item." },
            { dimension: "technicalSkills", detail: "Group skills into clear categories." }
        ]
    });
    assert.deepEqual(result.feedback, [
        { dimension: "technicalSkills", detail: "Group skills into clear categories." }
    ]);
});

test("score weights total exactly 100 percent", () => {
    assert.equal(Object.values(RESUME_READINESS_WEIGHTS).reduce((sum, value) => sum + value, 0), 100);
});
