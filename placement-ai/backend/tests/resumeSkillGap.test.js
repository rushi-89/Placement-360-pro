import assert from "node:assert/strict";
import test from "node:test";
import { buildResumeSkillGap } from "../utils/resumeSkillGap.js";

const analysis = {
    skillGroups: {
        technicalSkills: ["React", "Node.js"],
        programmingLanguages: ["JavaScript"],
        toolsAndPlatforms: ["Git"]
    }
};
const match = {
    matchedRequiredSkills: ["React", "JavaScript"],
    missingRequiredSkills: ["Docker"],
    matchedPreferredSkills: ["Git"],
    missingPreferredSkills: ["Kubernetes"]
};

test("builds role-specific strengths and missing-skill priorities from resume evidence", () => {
    const result = buildResumeSkillGap(analysis, match);
    assert.deepEqual(result.currentSkills, ["React", "Node.js", "JavaScript", "Git"]);
    assert.deepEqual(result.strongAreas, ["React", "JavaScript", "Git"]);
    assert.deepEqual(result.weakAreas, ["Docker", "Kubernetes"]);
    assert.equal(result.recommendations[0].priority, "High");
    assert.equal(result.recommendations[1].priority, "Medium");
    assert.deepEqual(result.targetSkills, ["Docker", "Kubernetes"]);
});

test("uses matched skills for continued practice when no gaps are identified", () => {
    const result = buildResumeSkillGap(analysis, {
        matchedRequiredSkills: ["React"],
        matchedPreferredSkills: ["Git"],
        missingRequiredSkills: [],
        missingPreferredSkills: []
    });
    assert.deepEqual(result.weakAreas, []);
    assert.deepEqual(result.targetSkills, ["React", "Git"]);
    assert.equal(result.recommendations.length, 0);
});

test("handles missing skill groups and match arrays safely", () => {
    const result = buildResumeSkillGap({}, {});
    assert.deepEqual(result.currentSkills, []);
    assert.deepEqual(result.strongAreas, []);
    assert.deepEqual(result.weakAreas, []);
    assert.deepEqual(result.targetSkills, []);
});
