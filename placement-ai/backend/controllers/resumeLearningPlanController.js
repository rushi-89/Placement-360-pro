import mongoose from "mongoose";
import Resume from "../models/Resume.js";
import ResumeJobMatch from "../models/ResumeJobMatch.js";
import ResumeLearningPlan from "../models/ResumeLearningPlan.js";
import { generateLearningRoadmap } from "../learningRoadmapGenerator.js";
import { buildResumeSkillGap } from "../utils/resumeSkillGap.js";

const ALLOWED_DURATIONS = new Set([7, 14, 30]);

export async function getMyResumeLearningPlans(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }
    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" }).select("_id").lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        const plans = await ResumeLearningPlan.find({ studentId: req.user.id, resumeId })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean();
        return res.status(200).json({ success: true, plans });
    } catch (error) {
        console.error("Get resume learning plans error:", error);
        return res.status(500).json({ success: false, message: "Unable to load resume learning plans." });
    }
}

export async function createMyResumeLearningPlan(req, res) {
    const { resumeId } = req.params;
    const jobMatchId = String(req.body.jobMatchId || "");
    const durationDays = Number(req.body.durationDays || 7);

    if (!mongoose.Types.ObjectId.isValid(resumeId) || !mongoose.Types.ObjectId.isValid(jobMatchId)) {
        return res.status(400).json({ success: false, message: "Choose a valid resume and saved job match." });
    }
    if (!ALLOWED_DURATIONS.has(durationDays)) {
        return res.status(400).json({ success: false, message: "Choose a 7, 14 or 30-day learning plan." });
    }

    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" })
            .select("analysis status")
            .lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        if (!resume.analysis) {
            return res.status(409).json({ success: false, message: "Analyse your resume before generating a learning plan." });
        }

        const jobMatch = await ResumeJobMatch.findOne({
            _id: jobMatchId,
            studentId: req.user.id,
            resumeId
        }).lean();
        if (!jobMatch) {
            return res.status(404).json({ success: false, message: "Saved job match not found for this resume." });
        }

        const skillAnalysis = buildResumeSkillGap(resume.analysis, jobMatch);
        const targetSkills = skillAnalysis.targetSkills;
        if (!targetSkills.length) {
            return res.status(409).json({
                success: false,
                message: "No target skills could be identified from this match. Check the job description and try matching again."
            });
        }

        const roadmap = await generateLearningRoadmap({
            role: jobMatch.jobTitle || "Target role",
            department: "",
            skills: targetSkills,
            skillAnalysis,
            durationDays
        });

        const [plan] = await ResumeLearningPlan.create([{
            studentId: req.user.id,
            resumeId,
            jobMatchId,
            role: jobMatch.jobTitle || "Target role",
            companyName: jobMatch.companyName || "",
            durationDays,
            currentSkills: skillAnalysis.currentSkills,
            targetSkills,
            skillAnalysis,
            roadmap
        }]);

        return res.status(201).json({ success: true, plan });
    } catch (error) {
        console.error("Create resume learning plan error:", error);
        return res.status(error.status || 500).json({
            success: false,
            message: error.message || "Unable to generate a resume-based learning plan."
        });
    }
}
