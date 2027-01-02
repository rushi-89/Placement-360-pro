import mongoose from "mongoose";
import Student from "../models/Student.js";
import Resume from "../models/Resume.js";
import Interview from "../models/Interview.js";
import ResumeJobMatch from "../models/ResumeJobMatch.js";
import ResumeLearningPlan from "../models/ResumeLearningPlan.js";
import PlacementDrive from "../models/PlacementDrive.js";
import PlacementApplication from "../models/PlacementApplication.js";
import StudyTask from "../models/StudyTask.js";

const text = (value, max = 500) => String(value ?? "").trim().slice(0, max);
const list = (value, limit = 20, max = 100) => Array.isArray(value)
    ? [...new Set(value.map(item => text(item, max)).filter(Boolean))].slice(0, limit)
    : [];
const round = value => value === null || value === undefined || value === ""
    ? null
    : (Number.isFinite(Number(value)) ? Math.round(Number(value) * 10) / 10 : null);

function compactResumeAnalysis(analysis) {
    if (!analysis || typeof analysis !== "object") return null;
    const groups = analysis.skillGroups || {};
    const skills = list([
        ...(groups.technicalSkills || []),
        ...(groups.programmingLanguages || []),
        ...(groups.frameworksAndLibraries || []),
        ...(groups.toolsAndPlatforms || []),
        ...(groups.domainSkills || []),
        ...(groups.softSkills || [])
    ], 60);
    return {
        profileSummary: text(analysis.profileSummary, 1200),
        targetRoles: list(analysis.targetRoles, 10),
        skills,
        projects: (Array.isArray(analysis.projects) ? analysis.projects : []).slice(0, 8).map(project => ({
            name: text(project?.name, 120),
            description: text(project?.description, 500),
            technologies: list(project?.technologies, 15, 80),
            outcomes: text(project?.outcomes, 300)
        })),
        experience: (Array.isArray(analysis.workExperience) ? analysis.workExperience : []).slice(0, 5).map(item => ({
            role: text(item?.role, 100),
            organization: text(item?.organization, 120),
            duration: text(item?.duration, 80),
            skills: list(item?.skills, 12, 80)
        })),
        strengths: list(analysis.strengths, 10),
        improvementAreas: list(analysis.improvementAreas, 10),
        learningPriorities: (Array.isArray(analysis.learningPriorities) ? analysis.learningPriorities : []).slice(0, 8).map(item => ({
            skill: text(item?.skill, 100),
            reason: text(item?.reason, 300),
            suggestedPractice: text(item?.suggestedPractice, 300)
        })),
        ats: analysis.ats ? {
            score: round(analysis.ats.score),
            suggestions: (Array.isArray(analysis.ats.suggestions) ? analysis.ats.suggestions : []).slice(0, 5).map(item => ({
                title: text(item?.title, 120),
                detail: text(item?.detail, 300),
                priority: text(item?.priority, 20)
            }))
        } : null,
        resumeReadiness: analysis.resumeReadiness || null
    };
}

function compactGithub(student) {
    const integration = student.githubIntegration || {};
    const repositories = Array.isArray(integration.repositories) ? integration.repositories : [];
    return {
        username: text(integration.username, 80),
        profileUrl: text(integration.profileUrl, 300),
        lastSyncedAt: integration.lastSyncedAt || null,
        repositories: repositories.slice(0, 8).map(repo => ({
            name: text(repo?.name, 100),
            fullName: text(repo?.fullName, 160),
            description: text(repo?.description, 300),
            primaryLanguage: text(repo?.primaryLanguage, 60),
            languages: repo?.languages instanceof Map
                ? Object.fromEntries([...repo.languages.entries()].slice(0, 10))
                : (repo?.languages && typeof repo.languages === "object"
                    ? Object.fromEntries(Object.entries(repo.languages).slice(0, 10)) : {}),
            topics: list(repo?.topics, 10, 60),
            analysisStatus: text(repo?.analysisStatus, 40),
            analysis: repo?.analysis && typeof repo.analysis === "object" ? {
                summary: text(repo.analysis.summary || repo.analysis.projectSummary || repo.analysis.overview, 700),
                skills: list(repo.analysis.skills || repo.analysis.identifiedSkills, 20)
            } : null
        }))
    };
}

function driveEligibility(drive, student, skillSet) {
    const branches = list(drive.eligibleBranches, 30).map(value => value.toLowerCase());
    const years = Array.isArray(drive.graduationYears) ? drive.graduationYears.map(Number) : [];
    const requiredSkills = list(drive.requiredSkills, 30);
    const branchOk = !branches.length || branches.includes(text(student.branch).toLowerCase());
    const yearOk = !years.length || years.includes(Number(student.graduationYear));
    const cgpaOk = drive.minimumCGPA == null || Number(student.cgpa) >= Number(drive.minimumCGPA);
    const twelfthOk = drive.minimumTwelfthPercentage == null ||
        Number(student.twelfthPercentage) >= Number(drive.minimumTwelfthPercentage);
    const missingSkills = requiredSkills.filter(skill => !skillSet.has(skill.toLowerCase()));
    return {
        likelyEligible: branchOk && yearOk && cgpaOk && twelfthOk && missingSkills.length === 0,
        checks: { branch: branchOk, graduationYear: yearOk, cgpa: cgpaOk, twelfthPercentage: twelfthOk },
        missingSkills
    };
}

export async function buildStudentContext(studentId) {
    if (!mongoose.Types.ObjectId.isValid(String(studentId || ""))) {
        const error = new Error("A valid authenticated student ID is required.");
        error.status = 400;
        throw error;
    }

    const student = await Student.findOne({ _id: studentId, role: "student" })
        .select("name email branch branches graduationYear cgpa twelfthPercentage targetRole skills manualSkills resumeSkills githubSkills activeResumeId githubIntegration")
        .lean();
    if (!student) {
        const error = new Error("Student profile not found.");
        error.status = 404;
        throw error;
    }

    const [resume, interviews, jobMatches, learningPlans, drives, applications, tasks] = await Promise.all([
        Resume.findOne({
            studentId: student._id,
            status: "analyzed",
            $or: [
                ...(student.activeResumeId ? [{ _id: student.activeResumeId }] : []),
                { isCurrent: true }
            ]
        }).select("_id version originalName analysis analyzedAt").sort({ isCurrent: -1, version: -1 }).lean(),
        Interview.find({ studentId: student._id, completed: true })
            .select("role department skills averageScore technicalSkillsScore communicationScore totalQuestions history interviewMode createdAt updatedAt")
            .sort({ createdAt: -1 }).limit(10).lean(),
        ResumeJobMatch.find({ studentId: student._id })
            .select("jobTitle companyName matchScore summary matchedRequiredSkills missingRequiredSkills matchedPreferredSkills missingPreferredSkills recommendations createdAt")
            .sort({ createdAt: -1 }).limit(5).lean(),
        ResumeLearningPlan.find({ studentId: student._id })
            .select("role companyName durationDays currentSkills targetSkills skillAnalysis roadmap createdAt")
            .sort({ createdAt: -1 }).limit(5).lean(),
        PlacementDrive.find({ status: "open", applicationDeadline: { $gte: new Date() } })
            .select("companyName jobRole positions location packageLPA eligibleBranches graduationYears minimumCGPA minimumTwelfthPercentage requiredSkills applicationDeadline driveDate")
            .sort({ applicationDeadline: 1 }).limit(12).lean(),
        PlacementApplication.find({ studentId: student._id })
            .select("driveId status appliedAt updatedAt")
            .populate({ path: "driveId", select: "companyName jobRole applicationDeadline status" })
            .sort({ appliedAt: -1 }).limit(10).lean(),
        StudyTask.find({ studentId: student._id })
            .select("title subject date time minutes priority done")
            .sort({ date: 1, time: 1 }).limit(12).lean()
    ]);

    const combinedSkills = list([
        ...(student.skills || []), ...(student.manualSkills || []),
        ...(student.resumeSkills || []), ...(student.githubSkills || [])
    ], 100, 100);
    const skillSet = new Set(combinedSkills.map(skill => skill.toLowerCase()));

    const interviewSummaries = interviews.map(interview => ({
        role: text(interview.role, 100),
        department: text(interview.department, 100),
        skills: list(interview.skills, 20),
        averageScore: round(interview.averageScore),
        technicalSkillsScore: round(interview.technicalSkillsScore),
        communicationScore: round(interview.communicationScore),
        totalQuestions: Number(interview.totalQuestions) || 0,
        attemptedQuestions: Array.isArray(interview.history) ? interview.history.length : 0,
        mode: text(interview.interviewMode, 20),
        completedAt: interview.updatedAt || interview.createdAt,
        scoreHighlights: (Array.isArray(interview.history) ? interview.history : []).slice(0, 10).map(entry => ({
            skill: text(entry?.topic || entry?.evaluation?.assessedSkill, 80),
            score: round(entry?.evaluation?.score),
            strengths: list(entry?.evaluation?.strengths, 3),
            missingConcepts: list(entry?.evaluation?.missingConcepts, 3),
            feedback: text(entry?.evaluation?.feedback, 250)
        }))
    }));

    return {
        generatedAt: new Date().toISOString(),
        student: {
            name: text(student.name, 120),
            branch: text(student.branch, 100),\n            targetRole: text(student.targetRole, 120),
            additionalBranches: list(student.branches, 10),
            graduationYear: student.graduationYear || null,
            cgpa: round(student.cgpa),
            twelfthPercentage: round(student.twelfthPercentage),
            skills: combinedSkills
        },
        resume: resume ? {
            id: String(resume._id),
            version: resume.version,
            fileName: text(resume.originalName, 180),
            analyzedAt: resume.analyzedAt,
            analysis: compactResumeAnalysis(resume.analysis)
        } : null,
        github: compactGithub(student),
        interviews: interviewSummaries,
        jobMatches: jobMatches.map(match => ({
            role: text(match.jobTitle, 120),
            company: text(match.companyName, 120),
            matchScore: round(match.matchScore),
            summary: text(match.summary, 700),
            matchedRequiredSkills: list(match.matchedRequiredSkills, 20),
            missingRequiredSkills: list(match.missingRequiredSkills, 20),
            matchedPreferredSkills: list(match.matchedPreferredSkills, 15),
            missingPreferredSkills: list(match.missingPreferredSkills, 15),
            recommendations: (Array.isArray(match.recommendations) ? match.recommendations : []).slice(0, 5).map(item => ({
                priority: text(item?.priority, 20),
                title: text(item?.title, 120),
                detail: text(item?.detail, 300)
            })),
            createdAt: match.createdAt
        })),
        learningPlans: learningPlans.map(plan => ({
            role: text(plan.role, 120),
            company: text(plan.companyName, 120),
            durationDays: plan.durationDays,
            currentSkills: list(plan.currentSkills, 30),
            targetSkills: list(plan.targetSkills, 30),
            skillAnalysis: plan.skillAnalysis,
            roadmap: plan.roadmap,
            createdAt: plan.createdAt
        })),
        placementOpportunities: drives.map(drive => ({
            company: text(drive.companyName, 120),
            role: text(drive.jobRole, 120),
            location: text(drive.location, 120),
            packageLPA: round(drive.packageLPA),
            requiredSkills: list(drive.requiredSkills, 30),\n            eligibleBranches: list(drive.eligibleBranches, 30),\n            graduationYears: Array.isArray(drive.graduationYears) ? drive.graduationYears.map(Number) : [],\n            minimumCGPA: round(drive.minimumCGPA),\n            minimumTwelfthPercentage: round(drive.minimumTwelfthPercentage),
            applicationDeadline: drive.applicationDeadline,
            eligibility: driveEligibility(drive, student, skillSet)
        })),
        applications: applications.filter(item => item.driveId).map(item => ({
            company: text(item.driveId.companyName, 120),
            role: text(item.driveId.jobRole, 120),
            driveStatus: text(item.driveId.status, 30),
            applicationStatus: text(item.status, 30),
            appliedAt: item.appliedAt,
            applicationDeadline: item.driveId.applicationDeadline
        })),
        studyTasks: tasks.map(task => ({
            title: text(task.title, 120),
            subject: text(task.subject, 60),
            date: task.date,
            time: task.time,
            minutes: task.minutes,
            priority: task.priority,
            done: Boolean(task.done)
        })),
        dataCoverage: {
            hasAnalyzedResume: Boolean(resume?.analysis),
            completedInterviewCount: interviews.length,
            savedJobMatchCount: jobMatches.length,
            savedLearningPlanCount: learningPlans.length,
            connectedGithub: Boolean(student.githubIntegration?.username)
        }
    };
}
