import mongoose from "mongoose";

const studyTaskSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: String, trim: true, maxlength: 60, default: "" },
    // Calendar day and time as the student chose them, so time zones cannot shift them.
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    time: { type: String, match: /^$|^([01]\d|2[0-3]):[0-5]\d$/, default: "" },
    minutes: { type: Number, min: 5, max: 600, default: 60 },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    done: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model("StudyTask", studyTaskSchema);
