// Canonical department values used by student, faculty and placement workflows.
export const DEPARTMENTS = [
    "CSE", "IT", "ENTC", "Mechanical", "Electrical",
    "Civil", "Instrumentation", "Textile", "Production", "Chemical"
];

const compact = value => String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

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

const ENTC_ALIASES = new Set([
    "ENTC", "EXTC", "ETC", "EANDTC", "EANDTCENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATION", "ELECTRONICSANDTELECOMMUNICATIONS",
    "ELECTRONICSANDTELECOMMUNICATIONENGINEERING",
    "ELECTRONICSANDTELECOMMUNICATIONSENGINEERING",
    "ELECTRONICSANDTELECOM", "ELECTRONICSANDTELECOMENGINEERING"
]);

export const normalizeDepartment = value => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    const key = compact(trimmed);
    if (ENTC_ALIASES.has(key)) return "ENTC";
    if (SHORT_CODE_ALIASES.has(key)) return SHORT_CODE_ALIASES.get(key);
    return DEPARTMENTS.find(department => compact(department) === key) || trimmed;
};

export const normalizeDepartmentList = values => {
    const list = Array.isArray(values) ? values : [values];
    const normalized = list.map(normalizeDepartment).filter(Boolean);
    return [...new Map(normalized.map(value => [value.toLowerCase(), value])).values()];
};

export const getDepartmentDisplayName = department => {
    const normalized = normalizeDepartment(department);
    return normalized === "ENTC" ? "ENTC — Electronics & Telecommunication" : normalized;
};
