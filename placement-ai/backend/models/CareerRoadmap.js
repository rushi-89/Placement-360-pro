import mongoose from "mongoose";

const roadmapTaskSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 800 },
    skill: { type: String, default: "", maxlength: 100 },
    category: { type: String, enum: ["learn", "practice", "project", "review"], default: "learn" },
    week: { type: Number, min: 1, max: 16, default: 1 },
    estimatedMinutes: { type: Number, min: 5, max: 1200, default: 60 },
    priority: { type: String, enum: ["high", "medium", "low"], default: "medium" },
    status: { type: String, enum: ["pending", "in_progress", "completed"], default: "pending" },
    completedAt: { type: Date, default: null }
}, { _id: true });

const careerRoadmapSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    targetRole: { type: String, required: true, maxlength: 120 },
    source: { type: String, enum: ["career_intelligence"], default: "career_intelligence" },
    tasks: { type: [roadmapTaskSchema], default: [] },
    generatedAt: { type: Date, default: Date.now },
    lastActivityAt: { type: Date, default: Date.now }
}, { timestamps: true });

careerRoadmapSchema.index({ studentId: 1, updatedAt: -1 });

export default mongoose.model("CareerRoadmap", careerRoadmapSchema);
