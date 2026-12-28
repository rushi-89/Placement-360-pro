import mongoose from "mongoose";

const resumeJobMatchSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: "Resume", required: true, index: true },
    jobTitle: { type: String, trim: true, default: "", maxlength: 120 },
    companyName: { type: String, trim: true, default: "", maxlength: 120 },
    jobDescriptionHash: { type: String, required: true, maxlength: 64 },
    matchScore: { type: Number, required: true, min: 0, max: 100 },
    breakdown: { type: mongoose.Schema.Types.Mixed, required: true },
    weights: { type: mongoose.Schema.Types.Mixed, required: true },
    summary: { type: String, required: true, maxlength: 1200 },
    matchedRequiredSkills: { type: [String], default: [] },
    missingRequiredSkills: { type: [String], default: [] },
    matchedPreferredSkills: { type: [String], default: [] },
    missingPreferredSkills: { type: [String], default: [] },
    relevantEvidence: [{
        requirement: { type: String, required: true, maxlength: 300 },
        evidence: { type: String, required: true, maxlength: 700 },
        source: { type: String, enum: ["skill", "project", "experience", "education", "certification", "profile", "other"], default: "other" }
    }],
    recommendations: [{
        priority: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
        title: { type: String, required: true, maxlength: 140 },
        detail: { type: String, required: true, maxlength: 700 }
    }],
    analysisModel: { type: String, default: "", maxlength: 120 }
}, { timestamps: true });

resumeJobMatchSchema.index({ studentId: 1, resumeId: 1, createdAt: -1 });
resumeJobMatchSchema.index(
    { studentId: 1, resumeId: 1, jobDescriptionHash: 1 },
    { unique: true, name: "unique_resume_job_description_match" }
);

export default mongoose.model("ResumeJobMatch", resumeJobMatchSchema);
