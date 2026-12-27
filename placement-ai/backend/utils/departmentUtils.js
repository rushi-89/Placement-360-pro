const ENTC_ALIAS_KEYS = new Set([
    "ENTC",
    "EXTC",
    "ETC",
    "EANDTC",
    "EANDTCENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATION",
    "ELECTRONICSANDTELECOMMUNICATIONS",
    "ELECTRONICSANDTELECOMMUNICATIONENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATIONSENGINEERING",
    "ELECTRONICSANDTELECOM",
    "ELECTRONICSANDTELECOMENGINEERING"
]);

const CANONICAL_DEPARTMENTS = new Map([
    ["CSE", "CSE"],
    ["IT", "IT"],
    ["MECHANICAL", "Mechanical"],
    ["ELECTRICAL", "Electrical"],
    ["CIVIL", "Civil"],
    ["CHEMICAL", "Chemical"],
    ["INSTRUMENTATION", "Instrumentation"],
    ["TEXTILE", "Textile"],
    ["ENTC", "ENTC"]
]);

const compact = value => String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

export const normalizeDepartment = value => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";

    const key = compact(trimmed);
    if (key === "COMPUTERSCIENCE" || key === "COMPUTERSCIENCEENGINEERING") return "CSE";
    if (ENTC_ALIAS_KEYS.has(key)) return "ENTC";
    return CANONICAL_DEPARTMENTS.get(key) || trimmed;
};

export const normalizeDepartmentList = values => {
    const submitted = Array.isArray(values) ? values : [values];
    const normalized = submitted.map(normalizeDepartment).filter(Boolean);
    return [...new Map(normalized.map(value => [value.toLowerCase(), value])).values()];
};

// Query patterns preserve access to legacy values while the startup migration
// converts stored student, faculty and placement-drive labels to canonical ENTC.
const ENTC_MATCH_PATTERNS = [
    new RegExp("^\\s*ENTC\\s*$", "i"),
    new RegExp("^\\s*EXTC\\s*$", "i"),
    new RegExp("^\\s*ETC\\s*$", "i"),
    new RegExp("^\\s*EANDTC(?:ENGINEERING)?\\s*$", "i"),
    new RegExp("^\\s*E\\s*AND\\s*TC(?:\\s+ENGINEERING)?\\s*$", "i"),
    new RegExp("^\\s*EANDTC(?:ENGINEERING)?\\s*$", "i"),
    new RegExp("^\\s*E\\s*&\\s*TC\\s*$", "i"),
    new RegExp("^\\s*E\\s+AND\\s+TC(?:\\s+ENGINEERING)?\\s*$", "i"),
    new RegExp("^\\s*ELECTRONICS\\s*(?:&|AND)\\s*TELECOMMUNICATIONS?(?:\\s+ENGINEERING)?\\s*$", "i"),
    new RegExp("^\\s*ELECTRONICS\\s*(?:&|AND)\\s*TELECOM(?:MUNICATIONS?)?(?:\\s+ENGINEERING)?\\s*$", "i")
];

export const getDepartmentMatchValues = department => {
    const normalized = normalizeDepartment(department);
    return normalized === "ENTC" ? ENTC_MATCH_PATTERNS : [normalized];
};

export const expandDepartmentMatchValues = departments => {
    return departments.flatMap(getDepartmentMatchValues);
};

export const getDepartmentDisplayName = department => {
    const normalized = normalizeDepartment(department);
    return normalized === "ENTC" ? "ENTC — Electronics & Telecommunication" : normalized;
};
