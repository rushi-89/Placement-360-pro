import assert from "node:assert/strict";
import test from "node:test";
import { setStudentSkillSources } from "../utils/resumeSkillSync.js";

test("removing resume skills preserves manual and independently imported skills", () => {
    const student = {
        manualSkills: ["AI ML"],
        resumeSkills: ["Java", "Spring Boot"],
        skills: ["AI ML", "Java", "Spring Boot", "GitHub imported skill"]
    };

    setStudentSkillSources(student, []);

    assert.deepEqual(student.manualSkills, ["AI ML", "GitHub imported skill"]);
    assert.deepEqual(student.resumeSkills, []);
    assert.deepEqual(student.skills, ["AI ML", "GitHub imported skill"]);
});

test("switching resumes replaces only the previous resume-derived skills", () => {
    const student = {
        manualSkills: ["Communication"],
        resumeSkills: ["Java", "Spring Boot"],
        skills: ["Communication", "Java", "Spring Boot", "Imported skill"]
    };

    setStudentSkillSources(student, ["Python", "Node.js"]);

    assert.deepEqual(student.manualSkills, ["Communication", "Imported skill"]);
    assert.deepEqual(student.resumeSkills, ["Python", "Node.js"]);
    assert.deepEqual(student.skills, ["Communication", "Imported skill", "Python", "Node.js"]);
});
