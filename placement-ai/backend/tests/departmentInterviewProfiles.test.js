import test from "node:test";
import assert from "node:assert/strict";
import {
    DEPARTMENT_INTERVIEW_PROFILES,
    getDepartmentInterviewProfile
} from "../departmentInterviewProfiles.js";

const expectedDepartments = [
    ["CSE", "CSE"],
    ["IT", "IT"],
    ["ENTC", "ENTC"],
    ["Mechanical", "MECHANICAL"],
    ["Electrical", "ELECTRICAL"],
    ["Civil", "CIVIL"],
    ["Instrumentation", "INSTRUMENTATION"],
    ["Textile", "TEXTILE"],
    ["Production", "PRODUCTION"],
    ["Chemical", "CHEMICAL"]
];

test("AI interview profiles cover every supported college department", () => {
    assert.equal(Object.keys(DEPARTMENT_INTERVIEW_PROFILES).length, 10);

    for (const [label, key] of expectedDepartments) {
        const profile = getDepartmentInterviewProfile(label);
        assert.ok(profile, `Missing AI interview profile for ${label}`);
        assert.equal(profile.department, key);
        assert.ok(profile.roles.length >= 3, `${label} should have role suggestions`);
        assert.ok(profile.skills.length >= 5, `${label} should have skill suggestions`);
    }
});

test("Production department aliases resolve to the Production interview profile", () => {
    const canonical = getDepartmentInterviewProfile("Production");
    const shortCode = getDepartmentInterviewProfile("PROD");
    const engineeringLabel = getDepartmentInterviewProfile("Production Engineering");

    assert.ok(canonical);
    assert.deepEqual(shortCode, canonical);
    assert.deepEqual(engineeringLabel, canonical);
});

test("Production profile offers manufacturing and process-focused interview preparation", () => {
    const profile = getDepartmentInterviewProfile("Production");

    assert.ok(profile.roles.includes("Production Engineer"));
    assert.ok(profile.roles.includes("Manufacturing Engineer"));
    assert.ok(profile.skills.includes("Production Planning and Control"));
    assert.ok(profile.skills.includes("Lean Manufacturing"));
    assert.ok(profile.skills.includes("Quality Control"));
});
