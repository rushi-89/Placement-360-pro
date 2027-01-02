import test from "node:test";
import assert from "node:assert/strict";
import { createStudentKnowledgeReindexScheduler } from "../ai-mentor/knowledgeIndexingService.js";

test("coalesces repeated updates for one student while a reindex is running", async () => {
    const calls = [];
    let releaseFirst;
    const scheduler = createStudentKnowledgeReindexScheduler(
        async studentId => {
            calls.push(studentId);
            if (calls.length === 1) {
                await new Promise(resolve => { releaseFirst = resolve; });
            }
            return { indexed: 1, removed: 0 };
        },
        callback => callback()
    );

    assert.equal(scheduler("student-a", "resume_updated"), true);
    await Promise.resolve();
    assert.equal(calls.length, 1);

    scheduler("student-a", "profile_updated");
    releaseFirst();

    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));

    assert.deepEqual(calls, ["student-a", "student-a"]);
});

test("keeps different students' reindex jobs independent", async () => {
    const calls = [];
    const scheduler = createStudentKnowledgeReindexScheduler(
        async studentId => { calls.push(studentId); return { indexed: 1, removed: 0 }; },
        callback => callback()
    );

    scheduler("student-a", "resume_updated");
    scheduler("student-b", "interview_completed");
    await new Promise(resolve => setImmediate(resolve));

    assert.deepEqual(calls.sort(), ["student-a", "student-b"]);
});

test("ignores missing student IDs", () => {
    let called = false;
    const scheduler = createStudentKnowledgeReindexScheduler(
        async () => { called = true; },
        callback => callback()
    );

    assert.equal(scheduler("", "profile_updated"), false);
    assert.equal(called, false);
});
