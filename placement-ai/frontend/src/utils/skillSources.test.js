import assert from "node:assert/strict";
import test from "node:test";
import { getSkillSources } from "../utils/skillSources.js";

test("separates resume-extracted skills from other profile skills", () => {
    assert.deepEqual(getSkillSources({
        skills: ["Java", "React", "AI ML", "Communication"],
        resumeSkills: ["Java", "React"]
    }), {
        allSkills: ["Java", "React", "AI ML", "Communication"],
        resumeSkills: ["Java", "React"],
        otherSkills: ["AI ML", "Communication"]
    });
});

test("uses case-insensitive matching and removes duplicate labels", () => {
    assert.deepEqual(getSkillSources({
        skills: ["Python", "python", "SQL", "Communication"],
        resumeSkills: ["PYTHON", "sql"]
    }), {
        allSkills: ["Python", "SQL", "Communication"],
        resumeSkills: ["PYTHON", "sql"],
        otherSkills: ["Communication"]
    });
});

test("supports legacy students with missing skill source arrays", () => {
    assert.deepEqual(getSkillSources({
        skills: ["C++", "Teamwork"]
    }), {
        allSkills: ["C++", "Teamwork"],
        resumeSkills: [],
        otherSkills: ["C++", "Teamwork"]
    });
});

test("does not mutate the student record", () => {
    const student = { skills: ["Go", "SQL"], resumeSkills: ["Go"] };
    const original = structuredClone(student);
    getSkillSources(student);
    assert.deepEqual(student, original);
});
