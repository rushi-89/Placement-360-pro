const uniqueSkills = values => {
    const result = [];
    const seen = new Set();
    for (const value of Array.isArray(values) ? values : []) {
        const skill = String(value ?? "").trim();
        const key = skill.toLowerCase();
        if (!skill || seen.has(key)) continue;
        seen.add(key);
        result.push(skill);
    }
    return result;
};

// The combined skills list is the source of truth. Resume skills are classified
// separately; all remaining profile skills stay in the independent category.
export function getSkillSources(student = {}) {
    const allSkills = uniqueSkills(student?.skills);
    const resumeSkills = uniqueSkills(student?.resumeSkills);
    const resumeSkillKeys = new Set(resumeSkills.map(skill => skill.toLowerCase()));
    const otherSkills = allSkills.filter(skill => !resumeSkillKeys.has(skill.toLowerCase()));

    return { allSkills, resumeSkills, otherSkills };
}
