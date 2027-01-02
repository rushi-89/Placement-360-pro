import mongoose from "mongoose";

const externalAptitudeAttemptSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true,
        index: true
    },
    provider: { type: String, enum: ["IndiaBIX"], default: "IndiaBIX", immutable: true },
    testId: {
        type: String,
        enum: ["random", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        required: true
    },
    testName: { type: String, required: true, trim: true },
    testUrl: { type: String, required: true },
    launchedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    reportedScore: { type: Number, min: 0, default: null },
    totalMarks: { type: Number, min: 1, default: 20 },
    percentage: { type: Number, min: 0, max: 100, default: null },
    verificationStatus: {
        type: String,
        enum: ["not_submitted", "self_reported"],
        default: "not_submitted"
    }
}, { timestamps: true });

externalAptitudeAttemptSchema.index({ studentId: 1, launchedAt: -1 });

export default mongoose.model("ExternalAptitudeAttempt", externalAptitudeAttemptSchema);
