import mongoose from "mongoose";

const resumeLearningPlanSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: "Resume", required: true, index: true },
    jobMatchId: { type: mongoose.Schema.Types.ObjectId, ref: "ResumeJobMatch", required: true, index: true },
    role: { type: String, default: "Target role", maxlength: 120 },
    companyName: { type: String, default: "", maxlength: 120 },
    durationDays: { type: Number, enum: [7, 14, 30], required: true },
    currentSkills: { type: [String], default: [] },
    targetSkills: { type: [String], default: [] },
    skillAnalysis: { type: mongoose.Schema.Types.Mixed, required: true },
    roadmap: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

resumeLearningPlanSchema.index({ studentId: 1, resumeId: 1, createdAt: -1 });

export default mongoose.model("ResumeLearningPlan", resumeLearningPlanSchema);
