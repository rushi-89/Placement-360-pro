import { buildStudentContext } from "./studentContextService.js";

const ROLE_CATALOG = [
    { title: "Full Stack Developer", category: "Software Development", skills: ["JavaScript", "React", "Node.js", "Express.js", "MongoDB", "REST APIs", "Git"] },
    { title: "Frontend Developer", category: "Software Development", skills: ["HTML", "CSS", "JavaScript", "React", "Responsive Design", "Accessibility", "Git"] },
    { title: "Backend Developer", category: "Software Development", skills: ["JavaScript", "Node.js", "Express.js", "REST APIs", "MongoDB", "SQL", "Authentication"] },
    { title: "Python Developer", category: "Software Development", skills: ["Python", "OOP", "SQL", "REST APIs", "Git", "Testing", "Data Structures"] },
    { title: "Data Analyst", category: "Data and Analytics", skills: ["Python", "SQL", "Excel", "Statistics", "Power BI", "Data Visualization", "Pandas"] },
    { title: "Machine Learning Engineer", category: "AI and Data", skills: ["Python", "Statistics", "Machine Learning", "Pandas", "NumPy", "SQL", "Model Evaluation"] },
    { title: "Java Developer", category: "Software Development", skills: ["Java", "OOP", "Data Structures", "SQL", "Spring Boot", "REST APIs", "Git"] },
    { title: "DevOps Engineer", category: "Cloud and Infrastructure", skills: ["Linux", "Git", "Docker", "CI/CD", "Cloud", "Networking", "Scripting"] }
];

const aliases = new Map([
    ["js", "javascript"], ["react.js", "react"], ["reactjs", "react"],
    ["node", "node.js"], ["nodejs", "node.js"], ["express", "express.js"],
    ["expressjs", "express.js"], ["mongo", "mongodb"], ["restful api", "rest apis"],
    ["api development", "rest apis"], ["html5", "html"], ["css3", "css"],
    ["powerbi", "power bi"], ["scikit-learn", "machine learning"],
    ["ml", "machine learning"], ["spring", "spring boot"]
]);

const clean = value => String(value || "").trim();
const normalize = value => {
    const key = clean(value).toLowerCase().replace(/\s+/g, " ");
    return aliases.get(key) || key;
};
const unique = values => [...new Map(values.map(value => [normalize(value), clean(value)])).values()].filter(Boolean);
const score = value => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

function roleMatch(role, skills) {
    const available = new Set(skills.map(normalize));
    const matched = role.skills.filter(skill => available.has(normalize(skill)));
    const missing = role.skills.filter(skill => !available.has(normalize(skill)));
    return { ...role, matchedSkills: matched, missingSkills: missing, matchScore: Math.round(matched.length / role.skills.length * 100) };
}

function getResumeScore(context) {
    const analysis = context.resume?.analysis;
    const values = [analysis?.ats?.score, analysis?.resumeReadiness?.score, analysis?.resumeReadiness?.overallScore]
        .map(Number).filter(value => Number.isFinite(value) && value >= 0 && value <= 100);
    return values.length ? score(values[0]) : null;
}

function getProjectEvidence(context) {
    const resumeProjects = context.resume?.analysis?.projects || [];
    const githubProjects = context.github?.repositories || [];
    const projectCount = resumeProjects.length + githubProjects.filter(repo => repo.analysisStatus === "analyzed").length;
    if (!context.resume && !context.github?.username) return null;
    return score(Math.min(100, projectCount * 25));
}

function buildReadiness(context, selectedRole) {
    const role = ROLE_CATALOG.find(item => normalize(item.title) === normalize(selectedRole)) || ROLE_CATALOG[0];
    const skills = unique([
        ...(context.student?.skills || []),
        ...(context.resume?.analysis?.skills || []),
        ...(context.github?.repositories || []).flatMap(repo => [...(repo.analysis?.skills || []), ...(repo.topics || [])])
    ]);
    const match = roleMatch(role, skills);
    const resumeScore = getResumeScore(context);
    const interviewScores = (context.interviews || []).map(item => Number(item.averageScore))
        .filter(value => Number.isFinite(value) && value > 0);
    const interviewScore = interviewScores.length
        ? score(interviewScores.reduce((sum, value) => sum + value, 0) / interviewScores.length)
        : null;
    const projectScore = getProjectEvidence(context);

    const dimensions = [
        { key: "roleSkills", label: "Target-role skills", value: match.matchScore, weight: 35, detail: `${match.matchedSkills.length} of ${role.skills.length} suggested skills found` },
        { key: "resume", label: "Resume quality", value: resumeScore, weight: 25, detail: resumeScore === null ? "Resume analysis score not available" : "Based on the latest available resume analysis" },
        { key: "interviews", label: "Interview performance", value: interviewScore, weight: 25, detail: interviewScore === null ? "Complete a mock interview to add evidence" : `Average of ${interviewScores.length} completed interview(s)` },
        { key: "projects", label: "Project evidence", value: projectScore, weight: 15, detail: projectScore === null ? "Connect GitHub or add projects to your resume" : "Based on available resume and analyzed GitHub projects" }
    ];
    const available = dimensions.filter(item => item.value !== null);
    const totalWeight = available.reduce((sum, item) => sum + item.weight, 0);
    const readinessScore = available.length >= 2 && totalWeight >= 60
        ? Math.round(available.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight)
        : null;

    return {
        targetRole: role.title,
        score: readinessScore,
        confidence: available.length >= 4 ? "high" : available.length >= 2 ? "moderate" : "limited",
        explanation: readinessScore === null
            ? "Add more profile evidence, analyse your resume, or complete a mock interview to calculate a meaningful readiness score."
            : "This is an indicative preparation score, not a placement probability or guarantee.",
        dimensions,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills
    };
}

function buildOpportunities(context) {
    const student = context.student || {};
    return (context.placementOpportunities || []).map(item => {
        const checks = [];
        const unknown = [];
        const branch = clean(student.branch).toLowerCase();
        const eligibleBranches = item.eligibleBranches || [];
        if (eligibleBranches.length && branch) checks.push({ label: "Branch", passed: eligibleBranches.some(value => normalize(value) === normalize(branch)) });
        else if (eligibleBranches.length) unknown.push("Branch");

        if (item.graduationYears?.length && student.graduationYear) checks.push({ label: "Graduation year", passed: item.graduationYears.includes(Number(student.graduationYear)) });
        else if (item.graduationYears?.length) unknown.push("Graduation year");

        if (item.minimumCGPA != null && student.cgpa != null) checks.push({ label: "CGPA", passed: Number(student.cgpa) >= Number(item.minimumCGPA) });
        else if (item.minimumCGPA != null) unknown.push("CGPA");

        if (item.minimumTwelfthPercentage != null && student.twelfthPercentage != null) checks.push({ label: "12th percentage", passed: Number(student.twelfthPercentage) >= Number(item.minimumTwelfthPercentage) });
        else if (item.minimumTwelfthPercentage != null) unknown.push("12th percentage");

        const skills = new Set((student.skills || []).map(normalize));
        const missingSkills = (item.requiredSkills || []).filter(skill => !skills.has(normalize(skill)));
        const failed = checks.some(check => !check.passed);
        const status = failed ? "not_eligible" : unknown.length ? "needs_profile_check" : missingSkills.length ? "skill_gaps" : "eligible";
        return { company: item.company, role: item.role, location: item.location, packageLPA: item.packageLPA,
            applicationDeadline: item.applicationDeadline, status, missingSkills, unknownRequirements: unknown,
            checks, requiredSkills: item.requiredSkills || [] };
    });
}

export async function getCareerIntelligence(studentId) {
    const context = await buildStudentContext(studentId);
    const roleMatches = ROLE_CATALOG.map(role => roleMatch(role, context.student?.skills || []))
        .sort((a, b) => b.matchScore - a.matchScore);
    const selectedRole = context.student?.targetRole || roleMatches[0]?.title || ROLE_CATALOG[0].title;
    const selected = buildReadiness(context, selectedRole);
    const opportunities = buildOpportunities(context);
    const recommendedRoles = roleMatches.slice(0, 5).map(role => ({
        title: role.title, category: role.category, matchScore: role.matchScore,
        matchedSkills: role.matchedSkills, missingSkills: role.missingSkills
    }));
    return {
        generatedAt: new Date().toISOString(),
        targetRole: selected.targetRole,
        availableRoles: ROLE_CATALOG.map(role => role.title),
        recommendedRoles,
        readiness: selected,
        opportunities: {
            eligible: opportunities.filter(item => item.status === "eligible"),
            skillGaps: opportunities.filter(item => item.status === "skill_gaps"),
            needsProfileCheck: opportunities.filter(item => item.status === "needs_profile_check"),
            notEligible: opportunities.filter(item => item.status === "not_eligible")
        },
        nextSteps: selected.missingSkills.slice(0, 5).map(skill => ({
            title: `Build ${skill} skills`,
            detail: `Practise ${skill} through a small project and add verifiable evidence to your profile.`,
            priority: "High"
        })),
        dataCoverage: context.dataCoverage
    };
}

export { ROLE_CATALOG };
