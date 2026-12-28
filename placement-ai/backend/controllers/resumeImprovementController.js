import mongoose from "mongoose";
import Resume from "../models/Resume.js";
import ResumeImprovement from "../models/ResumeImprovement.js";
import { generateResumeImprovement } from "../resumeImprovementStudio.js";

export async function getMyResumeImprovements(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }
    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" }).select("_id").lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        const reports = await ResumeImprovement.find({ studentId: req.user.id, resumeId })
            .sort({ createdAt: -1 })
            .limit(5)
            .lean();
        return res.status(200).json({ success: true, reports });
    } catch (error) {
        console.error("Get resume improvement reports error:", error);
        return res.status(500).json({ success: false, message: "Unable to load resume improvement history." });
    }
}

export async function createMyResumeImprovement(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }
    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" })
            .select("analysis status")
            .lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        if (!resume.analysis) {
            return res.status(409).json({ success: false, message: "Analyse this resume before opening the improvement studio." });
        }
        const result = await generateResumeImprovement(resume.analysis);
        const [report] = await ResumeImprovement.create([{
            studentId: req.user.id,
            resumeId,
            ...result.improvement,
            analysisModel: result.model
        }]);
        return res.status(201).json({ success: true, report });
    } catch (error) {
        console.error("Create resume improvement report error:", error);
        return res.status(error.status || 502).json({
            success: false,
            message: error.message || "Unable to generate resume improvements."
        });
    }
}
