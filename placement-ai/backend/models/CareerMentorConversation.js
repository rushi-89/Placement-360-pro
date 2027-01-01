import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, trim: true, maxlength: 8000 },
    model: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now }
}, { _id: true });

const careerMentorConversationSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true,
        index: true
    },
    title: { type: String, trim: true, maxlength: 100, default: "New conversation" },
    messages: { type: [messageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

careerMentorConversationSchema.index({ studentId: 1, lastMessageAt: -1 });

export default mongoose.model("CareerMentorConversation", careerMentorConversationSchema);
