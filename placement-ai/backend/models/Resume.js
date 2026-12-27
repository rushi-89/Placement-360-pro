import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    version: { type: Number, required: true, min: 1 },
    originalName: { type: String, required: true, trim: true, maxlength: 180 },
    mimeType: {
        type: String,
        required: true,
        enum: [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain"
        ]
    },
    fileSize: { type: Number, required: true, min: 1 },
    fileHash: { type: String, required: true },
    // Stored in a separate collection so file bytes do not enlarge Student documents.
    fileBuffer: { type: Buffer, required: true, select: false },
    status: { type: String, enum: ["analyzing", "analyzed", "failed"], default: "analyzing", index: true },
    isCurrent: { type: Boolean, default: false, index: true },
    analysis: { type: mongoose.Schema.Types.Mixed, default: null },
    analysisModel: { type: String, default: "" },
    analyzedAt: { type: Date, default: null },
    errorMessage: { type: String, default: "", maxlength: 500 }
}, { timestamps: true });

resumeSchema.index({ studentId: 1, version: -1 });
resumeSchema.index({ studentId: 1, fileHash: 1, status: 1 });
resumeSchema.index({ studentId: 1, version: 1 }, { unique: true });

export default mongoose.model("Resume", resumeSchema);
