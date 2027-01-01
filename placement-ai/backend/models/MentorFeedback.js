import mongoose from "mongoose";

const mentorFeedbackSchema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    facultyId: { type: mongoose.Schema.Types.ObjectId, ref: "Faculty", required: true, index: true },
    feedback: { type: String, required: true, trim: true, maxlength: 2000 },
    strengths: { type: [String], default: [] },
    improvementAreas: { type: [String], default: [] },
    actionItems: { type: [String], default: [] },
    status: { type: String, enum: ["pending", "in_progress", "completed"], default: "pending" },
    followUpDate: { type: Date, default: null }
}, { timestamps: true });

const MentorFeedback = mongoose.model("MentorFeedback", mentorFeedbackSchema);
export default MentorFeedback;
