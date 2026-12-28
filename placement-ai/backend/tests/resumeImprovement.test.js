import assert from "node:assert/strict";
import test from "node:test";
import { normalizeResumeImprovement } from "../utils/resumeImprovement.js";

const analysis = {
    profileSummary: "Computer engineering student with React and Node.js project experience.",
    projects: [{ name: "Placement Portal", description: "Built a student placement portal.", technologies: ["React", "Node.js"], outcomes: "Used by a student team.", link: "" }],
    workExperience: [{ role: "Intern", organization: "ABC", duration: "2 months", description: "Built API endpoints.", skills: ["Node.js"] }]
};

const validDraft = {
    summaryRewrite: "Computer engineering student with project experience building a placement portal using React and Node.js.",
    rewrites: [{ section: "project", itemIndex: 0, improvedText: "Built a student placement portal using React and Node.js, supporting placement workflows.", rationale: "Names the contribution and technologies.", priority: "High" }],
    priorityFixes: [{ priority: "Medium", title: "Clarify project outcomes", detail: "Explain the actual result of the placement portal." }],
    checklist: ["Verify every technical claim before using the rewritten text."]
};

test("normalizes improvement drafts and derives original text from saved resume evidence", () => {
    const result = normalizeResumeImprovement(validDraft, analysis);
    assert.equal(result.rewrites[0].itemLabel, "Placement Portal");
    assert.match(result.rewrites[0].originalText, /Built a student placement portal/);
    assert.equal(result.summaryOriginal, analysis.profileSummary);
});

test("ignores rewrites for missing or invalid source indexes", () => {
    const result = normalizeResumeImprovement({
        ...validDraft,
        rewrites: [
            { section: "project", itemIndex: 4, improvedText: "Invented project.", rationale: "x" },
            { section: "experience", itemIndex: -1, improvedText: "Invented job.", rationale: "x" },
            { section: "unknown", itemIndex: 0, improvedText: "Invalid section.", rationale: "x" }
        ]
    }, analysis);
    assert.deepEqual(result.rewrites, []);
});

test("removes duplicate rewrite entries for the same source item", () => {
    const result = normalizeResumeImprovement({
        ...validDraft,
        rewrites: [
            ...validDraft.rewrites,
            { section: "project", itemIndex: 0, improvedText: "Second rewrite.", rationale: "duplicate", priority: "Low" }
        ]
    }, analysis);
    assert.equal(result.rewrites.length, 1);
});

test("sanitizes unknown priorities and bounds checklist output", () => {
    const result = normalizeResumeImprovement({
        ...validDraft,
        rewrites: [{ section: "project", itemIndex: 0, improvedText: "Updated project text.", rationale: "Clearer.", priority: "Urgent" }],
        priorityFixes: [{ priority: "Urgent", title: "Improve", detail: "Clarify facts." }],
        checklist: Array.from({ length: 15 }, (_, index) => "Review item " + index)
    }, analysis);
    assert.equal(result.rewrites[0].priority, "Medium");
    assert.equal(result.priorityFixes[0].priority, "Medium");
    assert.equal(result.checklist.length, 10);
});

test("rejects an improvement result without a suggested summary", () => {
    assert.equal(normalizeResumeImprovement({ ...validDraft, summaryRewrite: "" }, analysis), null);
});
