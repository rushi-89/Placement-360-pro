import mongoose from "mongoose";

const driveAnnouncementEmailSchema = new mongoose.Schema({
    driveId: { type: mongoose.Schema.Types.ObjectId, ref: "PlacementDrive", required: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    recipientRole: { type: String, enum: ["student", "faculty"], required: true },
    status: { type: String, enum: ["pending", "sending", "sent", "failed"], default: "pending", index: true },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    sentAt: { type: Date, default: null }
}, { timestamps: true });

driveAnnouncementEmailSchema.index({ driveId: 1, recipientEmail: 1 }, { unique: true });
export default mongoose.model("DriveAnnouncementEmail", driveAnnouncementEmailSchema);
