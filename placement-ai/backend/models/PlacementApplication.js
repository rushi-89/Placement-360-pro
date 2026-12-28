import mongoose from "mongoose";

const applicationStatusHistorySchema = new mongoose.Schema({
    status: { type: String, enum: ["applied", "shortlisted", "rejected", "selected"], required: true },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    changedAt: { type: Date, default: Date.now }
}, { _id: false });

const placementApplicationSchema = new mongoose.Schema({
    driveId: { type: mongoose.Schema.Types.ObjectId, ref: "PlacementDrive", required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    status: { type: String, enum: ["applied", "shortlisted", "rejected", "selected"], default: "applied" },
    appliedAt: { type: Date, default: Date.now },
    statusHistory: { type: [applicationStatusHistorySchema], default: [] }
}, { timestamps: true });

placementApplicationSchema.index({ driveId: 1, studentId: 1 }, { unique: true });
export default mongoose.model("PlacementApplication", placementApplicationSchema);
