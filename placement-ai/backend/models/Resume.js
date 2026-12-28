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
    // Older records keep their file bytes in MongoDB; new configured uploads use Cloudinary.
    fileBuffer: {
        type: Buffer,
        required: function requireBufferForLegacyStorage() {
            return (this.storageProvider || "mongodb") === "mongodb" &&
                !["deleting", "deleted"].includes(this.status);
        },
        select: false
    },
    storageProvider: {
        type: String,
        enum: ["mongodb", "cloudinary"],
        default: "mongodb",
        index: true
    },
    cloudinaryPublicId: { type: String, default: "", select: false },
    cloudinaryAssetId: { type: String, default: "", select: false },
    cloudinaryResourceType: { type: String, enum: ["raw"], default: "raw", select: false },
    cloudinaryDeliveryType: { type: String, enum: ["authenticated"], default: "authenticated", select: false },
    status: { type: String, enum: ["analyzing", "analyzed", "failed", "deleting", "deleted"], default: "analyzing", index: true },
    storageDeletionStatus: {
        type: String,
        enum: ["not_requested", "pending", "failed", "deleted"],
        default: "not_requested"
    },
    deletedAt: { type: Date, default: null },
    storageDeletedAt: { type: Date, default: null },
    isCurrent: { type: Boolean, default: false, index: true },
    analysis: { type: mongoose.Schema.Types.Mixed, default: null },
    analysisModel: { type: String, default: "" },
    analyzedAt: { type: Date, default: null },
    errorMessage: { type: String, default: "", maxlength: 500 }
}, { timestamps: true });

resumeSchema.index({ studentId: 1, version: -1 });
resumeSchema.index({ studentId: 1, fileHash: 1, status: 1 });
resumeSchema.index({ studentId: 1, version: 1 }, { unique: true });
// Enforce at most one analyzed/current resume per student, even under concurrent requests.
resumeSchema.index(
    { studentId: 1 },
    {
        unique: true,
        partialFilterExpression: { isCurrent: true, status: "analyzed" },
        name: "one_analyzed_current_resume_per_student"
    }
);

export default mongoose.model("Resume", resumeSchema);
