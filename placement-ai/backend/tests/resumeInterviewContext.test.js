import assert from "node:assert/strict";
import test from "node:test";
import { buildResumeInterviewContext, getResumeQuestionFocus, hasResumeInterviewEvidence } from "../utils/resumeInterviewContext.js";
const analysis = {
    profileSummary: "Computer engineering student with web projects.",
    email: "private@example.com",
    phoneNumber: "9999999999",
    skillGroups: { programmingLanguages: ["JavaScript", "Python"], frameworksAndLibraries: ["React", "Node.js"] },
    projects: [{ name: "Placement Portal", description: "Built a placement portal.", technologies: ["React", "Node.js"], outcomes: "Used by students.", link: "https://private.example" }],
    workExperience: [{ role: "Intern", organization: "Example Labs", duration: "2 months", description: "Built API endpoints.", skills: ["Node.js"] }],
    education: [{ qualification: "B.E.", institution: "Engineering College", graduationYear: "2027", result: "8.5 CGPA" }],
    certifications: [{ name: "Cloud Fundamentals", issuer: "Example", year: "2025" }]
};
test("builds compact context from analysed resume evidence", () => {
    const context = buildResumeInterviewContext(analysis);
    assert.equal(context.profileSummary, analysis.profileSummary);
    assert.deepEqual(context.skills, ["JavaScript", "Python", "React", "Node.js"]);
    assert.equal(context.projects[0].name, "Placement Portal");
    assert.equal(context.experience[0].organization, "Example Labs");
    assert.equal(context.education[0].graduationYear, "2027");
    assert.equal(context.certifications[0].name, "Cloud Fundamentals");
});
test("does not copy direct contact information or project hyperlinks", () => {
    const context = buildResumeInterviewContext(analysis);
    assert.equal("email" in context, false);
    assert.equal("phoneNumber" in context, false);
    assert.equal("link" in context.projects[0], false);
});
test("bounds lists and long text fields", () => {
    const context = buildResumeInterviewContext({
        skillGroups: { technicalSkills: Array.from({ length: 60 }, (_, index) => "Skill " + index) },
        projects: Array.from({ length: 8 }, (_, index) => ({ name: "Project " + index, description: "D".repeat(1000), technologies: Array.from({ length: 20 }, (_, skill) => "Tool " + skill) }))
    });
    assert.equal(context.skills.length, 20);
    assert.equal(context.projects.length, 4);
    assert.equal(context.projects[0].description.length, 600);
    assert.equal(context.projects[0].technologies.length, 10);
});
test("alternates resume-evidence and selected-skill questions", () => {
    const context = buildResumeInterviewContext(analysis);
    assert.equal(getResumeQuestionFocus(context, 1), "resume");
    assert.equal(getResumeQuestionFocus(context, 2), "skill");
    assert.equal(getResumeQuestionFocus(context, 3), "resume");
    assert.equal(getResumeQuestionFocus(null, 1), "skill");
});
test("returns no context when resume has no usable evidence", () => {
    assert.equal(buildResumeInterviewContext({ skillGroups: {}, projects: [] }), null);
    assert.equal(hasResumeInterviewEvidence(null), false);
});
