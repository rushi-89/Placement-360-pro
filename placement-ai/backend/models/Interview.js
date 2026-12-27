import mongoose from "mongoose";

const interviewSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true
        },
        role: { type: String, required: true },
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
<<<<<<< Updated upstream
        videoSdkRoomId: { type: String, default: "" }
=======
        videoSdkRoomId: { type: String, default: "" },
        assessment: { type: mongoose.Schema.Types.Mixed },
        // Only filled on interviews taken before conversations stopped being saved.
        transcript: { type: [mongoose.Schema.Types.Mixed], default: undefined }
>>>>>>> Stashed changes
    },
    { timestamps: true }
);

const Interview = mongoose.model("Interview", interviewSchema);

export default Interview;
