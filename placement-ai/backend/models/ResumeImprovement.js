import mongoose from "mongoose";

const resumeImprovementSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: "Resume", required: true, index: true },
    summaryOriginal: { type: String, default: "", maxlength: 1200 },
    summaryRewrite: { type: String, required: true, maxlength: 1600 },
    rewrites: [{
        section: { type: String, enum: ["project", "experience"], required: true },
        itemIndex: { type: Number, required: true, min: 0 },
        itemLabel: { type: String, required: true, maxlength: 180 },
        originalText: { type: String, required: true, maxlength: 1800 },
        improvedText: { type: String, required: true, maxlength: 1600 },
        rationale: { type: String, default: "", maxlength: 600 },
        priority: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" }
    }],
    priorityFixes: [{
        priority: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },
        title: { type: String, required: true, maxlength: 140 },
        detail: { type: String, required: true, maxlength: 700 }
    }],
    checklist: { type: [String], default: [] },
    analysisModel: { type: String, default: "", maxlength: 120 }
}, { timestamps: true });

resumeImprovementSchema.index({ studentId: 1, resumeId: 1, createdAt: -1 });

export default mongoose.model("ResumeImprovement", resumeImprovementSchema);
