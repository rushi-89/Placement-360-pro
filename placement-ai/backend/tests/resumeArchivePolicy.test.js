import assert from "node:assert/strict";
import test from "node:test";
import { canDeleteArchivedResume } from "../utils/resumeArchivePolicy.js";

test("allows deletion of an analysed, non-current archived version", () => {
    assert.equal(canDeleteArchivedResume({
        _id: "archive-1",
        status: "analyzed",
        isCurrent: false
    }, "active-2"), true);
});

test("rejects the active version even if its current flag is inconsistent", () => {
    assert.equal(canDeleteArchivedResume({
        _id: "active-1",
        status: "analyzed",
        isCurrent: false
    }, "active-1"), false);
});

test("rejects current, deleting, deleted and failed records", () => {
    for (const resume of [
        { _id: "a", status: "analyzed", isCurrent: true },
        { _id: "b", status: "deleting", isCurrent: false },
        { _id: "c", status: "deleted", isCurrent: false },
        { _id: "d", status: "failed", isCurrent: false }
    ]) {
        assert.equal(canDeleteArchivedResume(resume), false);
    }
});
