
import mongoose from "mongoose";

const interviewSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true
        },

        role: {
            type: String,
            required: true
        },

        department: {
            type: String,
            trim: true,
            default: ""
        },

        skills: {
            type: [String],
            default: []
        },

        currentQuestion: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        currentDifficulty: {
            type: String,
            default: "medium"
        },

        totalQuestions: {
            type: Number,
            default: 5
        },

        questions: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        history: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        averageScore: {
            type: Number,
            default: 0
        },

        completed: {
            type: Boolean,
            default: false
        },

        interviewMode: { type: String, enum: ["text", "voice"], default: "text" },
        videoSdkRoomId: { type: String, default: "" },
        transcript: { type: [mongoose.Schema.Types.Mixed], default: [] }
    },
    { timestamps: true }
);

const Interview = mongoose.model("Interview", interviewSchema);

export default Interview;
