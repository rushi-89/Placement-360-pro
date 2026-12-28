const uniqueSkills = values => {
    const result = [];
    const seen = new Set();
    for (const value of values || []) {
        const skill = String(value ?? "").trim();
        const key = skill.toLowerCase();
        if (!skill || seen.has(key)) continue;
        seen.add(key);
        result.push(skill);
    }
    return result;
};

// Keep independently added/imported skills while replacing only the active
// resume-derived skill set.
export function setStudentSkillSources(student, activeResumeSkills = []) {
    const previousResumeSkills = new Set(
        (student.resumeSkills || []).map(value => String(value).trim().toLowerCase())
    );
    const existingSkills = Array.isArray(student.skills) ? student.skills : [];
    const independentSkills = existingSkills.filter(
        value => !previousResumeSkills.has(String(value).trim().toLowerCase())
    );
    const manualSkills = uniqueSkills([
        ...(Array.isArray(student.manualSkills) ? student.manualSkills : []),
        ...independentSkills
    ]);
    const resumeSkills = uniqueSkills(activeResumeSkills);

    student.manualSkills = manualSkills;
    student.resumeSkills = resumeSkills;
    student.skills = uniqueSkills([...manualSkills, ...resumeSkills]);
    return student.skills;
}
