import mongoose from "mongoose";

const careerKnowledgeChunkSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    sourceType: {
        type: String,
        enum: ["student_profile", "resume_analysis", "github_project", "interview_summary", "career_plan"],
        required: true
    },
    sourceId: { type: String, default: "" },
    content: { type: String, required: true, maxlength: 5000 },
    contentHash: { type: String, required: true },
    embedding: { type: [Number], required: true },
    embeddingModel: { type: String, required: true },
    embeddingDimensions: { type: Number, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    embeddedAt: { type: Date, default: Date.now }
}, { timestamps: true });

careerKnowledgeChunkSchema.index(
    { studentId: 1, contentHash: 1 },
    { unique: true, name: "student_content_hash_unique" }
);
careerKnowledgeChunkSchema.index({ studentId: 1, sourceType: 1 });

export default mongoose.model("CareerKnowledgeChunk", careerKnowledgeChunkSchema);
