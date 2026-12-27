export const DEPARTMENTS = Object.freeze([
    "CSE", "IT", "ENTC", "Mechanical", "Electrical",
    "Civil", "Instrumentation", "Textile", "Production", "Chemical"
]);

const ENTC_ALIAS_KEYS = new Set([
    "ENTC", "EXTC", "ETC", "EANDTC", "EANDTCENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATION", "ELECTRONICSANDTELECOMMUNICATIONS",
    "ELECTRONICSANDTELECOMMUNICATIONENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATIONSENGINEERING",
    "ELECTRONICSANDTELECOM", "ELECTRONICSANDTELECOMENGINEERING"
]);

const SHORT_CODE_ALIASES = new Map([
    ["COMPUTERSCIENCE", "CSE"], ["COMPUTERSCIENCEENGINEERING", "CSE"],
    ["MECH", "Mechanical"], ["ME", "Mechanical"],
    ["EE", "Electrical"], ["EEE", "Electrical"],
    ["CE", "Civil"],
    ["INSTRU", "Instrumentation"], ["INSTR", "Instrumentation"],
    ["TX", "Textile"], ["TT", "Textile"],
    ["PROD", "Production"],
    ["CHEM", "Chemical"], ["CHE", "Chemical"]
]);

const compact = value => String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
const CANONICAL_DEPARTMENTS = new Map(DEPARTMENTS.map(department => [compact(department), department]));

export const normalizeDepartment = value => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    const key = compact(trimmed);
    if (ENTC_ALIAS_KEYS.has(key)) return "ENTC";
    if (SHORT_CODE_ALIASES.has(key)) return SHORT_CODE_ALIASES.get(key);
    return CANONICAL_DEPARTMENTS.get(key) || trimmed;
};

export const normalizeDepartmentList = values => {
    const submitted = Array.isArray(values) ? values : [values];
    const normalized = submitted.map(normalizeDepartment).filter(Boolean);
    return [...new Map(normalized.map(value => [value.toLowerCase(), value])).values()];
};

const ENTC_MATCH_PATTERNS = [
    /^\s*ENTC\s*$/i,
    /^\s*EXTC\s*$/i,
    /^\s*ETC\s*$/i,
    /^\s*EANDTC(?:ENGINEERING)?\s*$/i,
    /^\s*E\s*AND\s*TC(?:\s+ENGINEERING)?\s*$/i,
    /^\s*E\s*&\s*TC\s*$/i,
    /^\s*ELECTRONICS\s*(?:&|AND)\s*TELECOMMUNICATIONS?(?:\s+ENGINEERING)?\s*$/i,
    /^\s*ELECTRONICS\s*(?:&|AND)\s*TELECOM(?:MUNICATIONS?)?(?:\s+ENGINEERING)?\s*$/i
];

const DEPARTMENT_MATCH_PATTERNS = new Map([
    ["CSE", [/^\s*CSE\s*$/i, /^\s*COMPUTER\s+SCIENCE(?:\s+ENGINEERING)?\s*$/i]],
    ["IT", [/^\s*IT\s*$/i, /^\s*INFORMATION\s+TECHNOLOGY\s*$/i]],
    ["Mechanical", [/^\s*(?:MECH|ME|MECHANICAL)\s*$/i]],
    ["Electrical", [/^\s*(?:EE|EEE|ELECTRICAL)\s*$/i]],
    ["Civil", [/^\s*(?:CE|CIVIL)\s*$/i]],
    ["Instrumentation", [/^\s*(?:INSTRU|INSTR|INSTRUMENTATION)\s*$/i]],
    ["Textile", [/^\s*(?:TX|TT|TEXTILE)\s*$/i]],
    ["Production", [/^\s*(?:PROD|PRODUCTION)\s*$/i]],
    ["Chemical", [/^\s*(?:CHEM|CHE|CHEMICAL)\s*$/i]]
]);

export const getDepartmentMatchValues = department => {
    const normalized = normalizeDepartment(department);
    if (normalized === "ENTC") return ENTC_MATCH_PATTERNS;
    return DEPARTMENT_MATCH_PATTERNS.get(normalized) || [normalized];
};

export const expandDepartmentMatchValues = departments =>
    departments.flatMap(getDepartmentMatchValues);

export const getDepartmentDisplayName = department => {
    const normalized = normalizeDepartment(department);
    return normalized === "ENTC" ? "ENTC — Electronics & Telecommunication" : normalized;
};
