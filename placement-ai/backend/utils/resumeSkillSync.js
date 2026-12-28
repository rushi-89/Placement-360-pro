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
    const previousResumeSkills = new Set((student.resumeSkills || []).map(value => String(value).trim().toLowerCase()));
    const previousGithubSkills = new Set((student.githubSkills || []).map(value => String(value).trim().toLowerCase()));
    const existingSkills = Array.isArray(student.skills) ? student.skills : [];
    const independentSkills = existingSkills.filter(value => {
        const key = String(value).trim().toLowerCase();
        return !previousResumeSkills.has(key) && !previousGithubSkills.has(key);
    });
    const manualSkills = uniqueSkills([...(student.manualSkills || []), ...independentSkills]);
    const resumeSkills = uniqueSkills(activeResumeSkills);
    const githubSkills = uniqueSkills(student.githubSkills || []);

    student.manualSkills = manualSkills;
    student.resumeSkills = resumeSkills;
    student.githubSkills = githubSkills;
    student.skills = uniqueSkills([...manualSkills, ...resumeSkills, ...githubSkills]);
    return student.skills;
}

export function setGithubSkillSources(student, activeGithubSkills = []) {
    const previousGithubSkills = new Set((student.githubSkills || []).map(value => String(value).trim().toLowerCase()));
    const existingSkills = Array.isArray(student.skills) ? student.skills : [];
    const independentSkills = existingSkills.filter(value =>
        !previousGithubSkills.has(String(value).trim().toLowerCase())
    );
    const resumeKeys = new Set((student.resumeSkills || []).map(value => String(value).trim().toLowerCase()));
    const manualSkills = uniqueSkills([...(student.manualSkills || []),
        ...independentSkills.filter(value => !resumeKeys.has(String(value).trim().toLowerCase()))
    ]);
    const resumeSkills = uniqueSkills(student.resumeSkills || []);
    const githubSkills = uniqueSkills(activeGithubSkills);

    student.manualSkills = manualSkills;
    student.resumeSkills = resumeSkills;
    student.githubSkills = githubSkills;
    student.skills = uniqueSkills([...manualSkills, ...resumeSkills, ...githubSkills]);
    return student.skills;
}
