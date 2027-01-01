import mongoose from "mongoose";

const driveNotificationSchema = new mongoose.Schema({
    driveId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "PlacementDrive",
        required: true,
        index: true
    },
    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: "recipientModel",
        required: true
    },
    recipientModel: { type: String, enum: ["Student", "Faculty"], default: "Student" },
    recipientRole: {
        type: String,
        enum: ["student", "faculty"],
        required: true
    },
    kind: {
        type: String,
        enum: ["faculty_announcement", "student_announcement"],
        required: true
    },
    department: { type: String, trim: true, default: "" },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 1200 },
    readAt: { type: Date, default: null },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: "Faculty", default: null }
}, { timestamps: true });

// A recipient gets one announcement of each kind per drive. Repeated requests are safe.
driveNotificationSchema.index(
    { driveId: 1, recipientId: 1, kind: 1, department: 1 },
    { unique: true }
);
driveNotificationSchema.index({ recipientId: 1, recipientRole: 1, createdAt: -1 });
driveNotificationSchema.index({ recipientId: 1, readAt: 1 });

export default mongoose.model("DriveNotification", driveNotificationSchema);
