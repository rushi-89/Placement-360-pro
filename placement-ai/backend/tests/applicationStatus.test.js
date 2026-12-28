import test from "node:test";
import assert from "node:assert/strict";
import {
    APPLICATION_STATUSES,
    isValidApplicationStatus,
    normalizeApplicationStatus,
    getApplicationStatusHistory
} from "../utils/applicationStatus.js";

test("application status catalogue contains the supported outcomes", () => {
    assert.deepEqual(APPLICATION_STATUSES, ["applied", "shortlisted", "rejected", "selected"]);
});

test("application status validation is case-insensitive and rejects unknown values", () => {
    assert.equal(isValidApplicationStatus("SHORTLISTED"), true);
    assert.equal(isValidApplicationStatus("selected"), true);
    assert.equal(isValidApplicationStatus("pending"), false);
    assert.equal(isValidApplicationStatus(""), false);
});

test("unknown legacy statuses normalize safely to applied", () => {
    assert.equal(normalizeApplicationStatus("REJECTED"), "rejected");
    assert.equal(normalizeApplicationStatus("in_review"), "applied");
});

test("saved application history is preserved in its stored order", () => {
    const history = [
        { status: "applied", note: "Application submitted" },
        { status: "shortlisted", note: "Selected for the next round" }
    ];
    assert.deepEqual(getApplicationStatusHistory({ statusHistory: history }), history);
});

test("older applications receive a clearly labelled current-status fallback", () => {
    const appliedAt = new Date("2026-12-01T10:00:00.000Z");
    const history = getApplicationStatusHistory({ status: "selected", appliedAt });
    assert.equal(history.length, 1);
    assert.equal(history[0].status, "selected");
    assert.equal(history[0].changedAt, appliedAt);
    assert.equal(history[0].legacy, true);
    assert.match(history[0].note, /not available for this earlier application/i);
});
