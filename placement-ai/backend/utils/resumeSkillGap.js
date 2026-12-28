const uniqueSkills = values => [...new Set(
    (Array.isArray(values) ? values : [])
        .map(value => String(value || "").trim())
        .filter(Boolean)
)];

export function buildResumeSkillGap(resumeAnalysis, jobMatch) {
    const groups = resumeAnalysis?.skillGroups || {};
    const currentSkills = uniqueSkills(Object.values(groups).flat());
    const matchedRequiredSkills = uniqueSkills(jobMatch?.matchedRequiredSkills);
    const matchedPreferredSkills = uniqueSkills(jobMatch?.matchedPreferredSkills);
    const missingRequiredSkills = uniqueSkills(jobMatch?.missingRequiredSkills);
    const missingPreferredSkills = uniqueSkills(jobMatch?.missingPreferredSkills);
    const strongAreas = uniqueSkills([...matchedRequiredSkills, ...matchedPreferredSkills]);
    const weakAreas = uniqueSkills([...missingRequiredSkills, ...missingPreferredSkills]);

    const recommendations = [
        ...missingRequiredSkills.map(topic => ({
            topic,
            priority: "High",
            reason: "This skill is listed as a required job criterion but is not evidenced in the selected resume.",
            action: "Study " + topic + " and complete a practical task or project that lets you demonstrate it before adding it to your resume."
        })),
        ...missingPreferredSkills.map(topic => ({
            topic,
            priority: "Medium",
            reason: "This skill is listed as preferred for the selected role but is not evidenced in the selected resume.",
            action: "Build familiarity with " + topic + " and create a small, verifiable example if it is relevant to your goals."
        }))
    ];

    const overallSummary = weakAreas.length
        ? "Your resume currently provides evidence for " + strongAreas.length + " matched job skills. " +
          missingRequiredSkills.length + " required and " + missingPreferredSkills.length +
          " preferred skills are not yet evidenced in this resume. These are evidence gaps, not proof that you cannot perform those skills."
        : "The selected resume provides evidence for the required and preferred skills identified in this job match. Use this plan to deepen relevant skills and prepare stronger practical examples.";

    return {
        currentSkills,
        matchedRequiredSkills,
        matchedPreferredSkills,
        missingRequiredSkills,
        missingPreferredSkills,
        strongAreas,
        weakAreas,
        recommendations,
        overallSummary,
        targetSkills: weakAreas.length ? weakAreas : strongAreas
    };
}
