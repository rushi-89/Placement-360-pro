import test from "node:test";
import assert from "node:assert/strict";
import {
    getCurrentAcademicYear,
    classifyStudentAcademicYear
} from "../utils/academicYear.js";

test("academic year starts on July 1 in India time", () => {
    assert.deepEqual(
        getCurrentAcademicYear(new Date("2026-07-01T00:00:00+05:30")),
        { startYear: 2026, endYear: 2027, label: "2026-27" }
    );
});

test("academic year remains the previous session through June 30", () => {
    assert.deepEqual(
        getCurrentAcademicYear(new Date("2027-06-30T23:59:59+05:30")),
        { startYear: 2026, endYear: 2027, label: "2026-27" }
    );
});

test("academic year advances on July 1", () => {
    assert.deepEqual(
        getCurrentAcademicYear(new Date("2027-07-01T00:00:00+05:30")),
        { startYear: 2027, endYear: 2028, label: "2027-28" }
    );
});

test("maps graduation years to first, second, third and final year", () => {
    const date = new Date("2026-12-26T12:00:00+05:30");
    const classifications = [2027, 2028, 2029, 2030].map(year =>
        classifyStudentAcademicYear(year, date)
    );

    assert.deepEqual(
        classifications.map(item => item.yearOfStudy),
        [4, 3, 2, 1]
    );
    assert.ok(classifications.every(item => item.status === "current"));
});

test("flags outdated, future and missing graduation years for review", () => {
    const date = new Date("2026-12-26T12:00:00+05:30");
    assert.equal(classifyStudentAcademicYear(2026, date).status, "graduated");
    assert.equal(classifyStudentAcademicYear(2031, date).status, "not_started");
    assert.equal(classifyStudentAcademicYear("", date).status, "needs_review");
});
