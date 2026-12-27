import test from "node:test";
import assert from "node:assert/strict";
import {
    DEPARTMENTS,
    normalizeDepartment,
    normalizeDepartmentList,
    getDepartmentMatchValues,
    expandDepartmentMatchValues
} from "../utils/departmentUtils.js";

test("department catalogue contains all ten college departments", () => {
    assert.deepEqual(DEPARTMENTS, [
        "CSE", "IT", "ENTC", "Mechanical", "Electrical",
        "Civil", "Instrumentation", "Textile", "Production", "Chemical"
    ]);
});

test("department normalizer accepts short branch codes", () => {
    const cases = {
        CSE: "CSE",
        IT: "IT",
        EXTC: "ENTC",
        MECH: "Mechanical",
        EE: "Electrical",
        CE: "Civil",
        INSTRU: "Instrumentation",
        TX: "Textile",
        PROD: "Production",
        CHEM: "Chemical"
    };
    for (const [input, expected] of Object.entries(cases)) {
        assert.equal(normalizeDepartment(input), expected);
    }
});

test("department aliases normalize consistently in lists", () => {
    assert.deepEqual(
        normalizeDepartmentList(["CSE", "PROD", "Production", "EXTC"]),
        ["CSE", "Production", "ENTC"]
    );
});

test("department lookup includes legacy branch labels", () => {
    assert.ok(getDepartmentMatchValues("CSE").some(value => value.test("Computer Science")));
    assert.ok(getDepartmentMatchValues("Mechanical").some(value => value.test("MECH")));
    assert.ok(getDepartmentMatchValues("Production").some(value => value.test("PROD")));
    assert.ok(expandDepartmentMatchValues(["CSE", "Production"]).length >= 4);
});
