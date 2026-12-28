import { createHash } from "node:crypto";
import mongoose from "mongoose";
import Resume from "../models/Resume.js";
import ResumeJobMatch from "../models/ResumeJobMatch.js";
import { matchResumeToJobDescription } from "../jobDescriptionMatcher.js";

const MAX_JOB_DESCRIPTION_LENGTH = 20000;

function cleanLabel(value) {
    return String(value || "").trim().slice(0, 120);
}

function hashJobDescription({ jobTitle, companyName, jobDescription }) {
    const normalized = [jobTitle, companyName, jobDescription]
        .map(value => String(value || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim())
        .join("\n");
    return createHash("sha256").update(normalized).digest("hex");
}

export async function getMyResumeJobMatches(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }

    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" }).select("_id").lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        const matches = await ResumeJobMatch.find({ studentId: req.user.id, resumeId })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean();
        return res.status(200).json({ success: true, matches });
    } catch (error) {
        console.error("Get resume job matches error:", error);
        return res.status(500).json({ success: false, message: "Unable to load job-match history." });
    }
}

export async function createMyResumeJobMatch(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }

    const jobTitle = cleanLabel(req.body.jobTitle);
    const companyName = cleanLabel(req.body.companyName);
    const jobDescription = String(req.body.jobDescription || "").trim();
    if (jobDescription.length < 100) {
        return res.status(400).json({ success: false, message: "Paste a job description with at least 100 characters." });
    }
    if (jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH) {
        return res.status(413).json({ success: false, message: "Job description must be 20,000 characters or fewer." });
    }

    try {
        const resume = await Resume.findOne({ _id: resumeId, studentId: req.user.id, status: "analyzed" })
            .select("analysis status")
            .lean();
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });
        if (!resume.analysis) {
            return res.status(409).json({ success: false, message: "Analyse this resume before matching it with a job description." });
        }

        const jobDescriptionHash = hashJobDescription({ jobTitle, companyName, jobDescription });
        const existing = await ResumeJobMatch.findOne({
            studentId: req.user.id,
            resumeId,
            jobDescriptionHash
        }).lean();
        if (existing) return res.status(200).json({ success: true, cached: true, match: existing });

        const result = await matchResumeToJobDescription({
            resumeAnalysis: resume.analysis,
            jobDescription,
            jobTitle,
            companyName
        });
        const payload = {
            studentId: req.user.id,
            resumeId,
            jobTitle,
            companyName,
            jobDescriptionHash,
            ...result.match,
            analysisModel: result.model
        };

        try {
            const [created] = await ResumeJobMatch.create([payload]);
            return res.status(201).json({ success: true, match: created });
        } catch (error) {
            if (error.code === 11000) {
                const concurrent = await ResumeJobMatch.findOne({ studentId: req.user.id, resumeId, jobDescriptionHash }).lean();
                if (concurrent) return res.status(200).json({ success: true, cached: true, match: concurrent });
            }
            throw error;
        }
    } catch (error) {
        console.error("Create resume job match error:", error);
        return res.status(error.status || 502).json({
            success: false,
            message: error.message || "Unable to compare this resume with the job description."
        });
    }
}
