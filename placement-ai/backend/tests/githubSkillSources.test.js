import assert from "node:assert/strict";
import test from "node:test";
import { setGithubSkillSources, setStudentSkillSources } from "../utils/resumeSkillSync.js";

test("resume skill replacement preserves GitHub evidence and manual skills", () => {
    const student = {
        manualSkills: ["Communication"],
        resumeSkills: ["Java"],
        githubSkills: ["React"],
        skills: ["Communication", "Java", "React"]
    };
    setStudentSkillSources(student, ["Python"]);
    assert.deepEqual(student.manualSkills, ["Communication"]);
    assert.deepEqual(student.resumeSkills, ["Python"]);
    assert.deepEqual(student.githubSkills, ["React"]);
    assert.deepEqual(student.skills, ["Communication", "Python", "React"]);
});

test("GitHub skill replacement preserves manual and resume sources", () => {
    const student = {
        manualSkills: ["Communication"],
        resumeSkills: ["Python"],
        githubSkills: ["React", "Node.js"],
        skills: ["Communication", "Python", "React", "Node.js"]
    };
    setGithubSkillSources(student, ["TypeScript", "PostgreSQL"]);
    assert.deepEqual(student.manualSkills, ["Communication"]);
    assert.deepEqual(student.resumeSkills, ["Python"]);
    assert.deepEqual(student.githubSkills, ["TypeScript", "PostgreSQL"]);
    assert.deepEqual(student.skills, ["Communication", "Python", "TypeScript", "PostgreSQL"]);
});

test("disconnecting GitHub removes only GitHub-derived skills", () => {
    const student = {
        manualSkills: ["AI ML"],
        resumeSkills: ["Java"],
        githubSkills: ["React"],
        skills: ["AI ML", "Java", "React"]
    };
    setGithubSkillSources(student, []);
    assert.deepEqual(student.skills, ["AI ML", "Java"]);
});
