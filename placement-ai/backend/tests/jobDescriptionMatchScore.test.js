import assert from "node:assert/strict";
import test from "node:test";
import { JOB_MATCH_WEIGHTS, normalizeJobMatch } from "../utils/jobDescriptionMatchScore.js";

const validMatch = {
    skillsAlignment: 100,
    experienceRelevance: 80,
    projectRelevance: 60,
    educationAlignment: 40,
    evidenceStrength: 20,
    summary: "The resume demonstrates relevant skills and projects.",
    matchedRequiredSkills: ["JavaScript", "React"],
    missingRequiredSkills: ["Docker"],
    matchedPreferredSkills: ["Git"],
    missingPreferredSkills: [],
    relevantEvidence: [{ requirement: "Build React interfaces", evidence: "Built a React dashboard.", source: "project" }],
    recommendations: [{ priority: "High", title: "Add evidence for Docker", detail: "Build and document a project using Docker after gaining that experience." }]
};

test("calculates the weighted job match score on the backend", () => {
    const result = normalizeJobMatch(validMatch);
    assert.equal(result.matchScore, 74);
    assert.deepEqual(result.weights, JOB_MATCH_WEIGHTS);
});

test("clamps all match dimensions into the 0–100 range", () => {
    const result = normalizeJobMatch({ ...validMatch, skillsAlignment: 150, evidenceStrength: -12 });
    assert.equal(result.breakdown.skillsAlignment, 100);
    assert.equal(result.breakdown.evidenceStrength, 0);
});

test("rejects incomplete dimension scores", () => {
    const incomplete = { ...validMatch };
    delete incomplete.projectRelevance;
    assert.equal(normalizeJobMatch(incomplete), null);
});

test("sanitizes evidence sources and recommendation priorities", () => {
    const result = normalizeJobMatch({
        ...validMatch,
        relevantEvidence: [{ requirement: "Requirement", evidence: "Evidence", source: "prompt" }],
        recommendations: [{ priority: "Urgent", title: "Title", detail: "Detail" }]
    });
    assert.equal(result.relevantEvidence[0].source, "other");
    assert.equal(result.recommendations[0].priority, "Medium");
});

test("match score weights total exactly 100 percent", () => {
    assert.equal(Object.values(JOB_MATCH_WEIGHTS).reduce((sum, value) => sum + value, 0), 100);
});
