// Department values are stored using one canonical value per department.
// ENTC and its legacy aliases (including EXTC and E&TC) resolve to ENTC.
export const DEPARTMENTS = [
    "CSE",
    "IT",
    "ENTC",
    "Mechanical",
    "Electrical",
    "Civil",
    "Chemical",
    "Instrumentation",
    "Textile"
];

const compact = value => String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

export const normalizeDepartment = value => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    const key = compact(trimmed);

    if (["COMPUTERSCIENCE", "COMPUTERSCIENCEENGINEERING"].includes(key)) return "CSE";

    if ([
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
    ].includes(key)) return "ENTC";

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
