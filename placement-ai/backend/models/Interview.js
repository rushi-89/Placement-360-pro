import mongoose from "mongoose";

const interviewSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true
        },
        role: { type: String, required: true },
        resumeId: { type: mongoose.Schema.Types.ObjectId, ref: "Resume", default: null },
        resumeBased: { type: Boolean, default: false },
        resumeContext: { type: mongoose.Schema.Types.Mixed, default: null, select: false },
        department: { type: String, trim: true, default: "" },
        skills: { type: [String], default: [] },

        // Only the active question is retained while an interview is in progress.
        // It is cleared when the interview is completed.
        currentQuestion: { type: mongoose.Schema.Types.Mixed, default: null },
        currentDifficulty: { type: String, default: "medium" },
        totalQuestions: { type: Number, default: 5 },

        // Stores score summaries and feedback only. Never store candidate answers,
        // question text, or a conversation transcript here.
        history: { type: [mongoose.Schema.Types.Mixed], default: [] },
        averageScore: { type: Number, default: 0 },
        technicalSkillsScore: { type: Number, default: 0 },
        communicationScore: { type: Number, default: 0 },
        completed: { type: Boolean, default: false },
        interviewMode: { type: String, enum: ["text", "voice"], default: "text" },
        livekitRoomName: { type: String, default: "", index: true },
        livekitRoomId: { type: String, default: "" },
        livekitJobId: { type: String, default: "" },
        voiceSummary: { type: String, default: "" },
        integrityMonitoringEnabled: { type: Boolean, default: false },
        integrityReport: { type: mongoose.Schema.Types.Mixed, default: null },
        projectDefenceEnabled: { type: Boolean, default: false },
        projectUrl: { type: String, default: "" },
        projectTitle: { type: String, default: "" },
        projectContext: { type: String, default: "", select: false }
    },
    { timestamps: true }
);

const Interview = mongoose.model("Interview", interviewSchema);

export default Interview;
