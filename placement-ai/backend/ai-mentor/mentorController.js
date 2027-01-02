import mongoose from "mongoose";
import CareerMentorConversation from "../models/CareerMentorConversation.js";
import { buildStudentContext } from "./studentContextService.js";
import { generateMentorReply } from "./mentorService.js";

export async function getMyMentorContext(req, res) {
    try {
        const context = await buildStudentContext(req.user.id);
        return res.status(200).json({ success: true, context });
    } catch (error) {
        console.error("[CareerMentor] Failed to build student context:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to build your career context."
        });
    }
}

export async function listMentorConversations(req, res) {
    try {
        const conversations = await CareerMentorConversation.find({ studentId: req.user.id })
            .select("title lastMessageAt createdAt updatedAt messages")
            .sort({ lastMessageAt: -1 })
            .limit(30)
            .lean();
        return res.status(200).json({
            success: true,
            conversations: conversations.map(item => ({
                _id: item._id,
                title: item.title,
                lastMessageAt: item.lastMessageAt,
                messageCount: item.messages?.length || 0,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt
            }))
        });
    } catch (error) {
        console.error("[CareerMentor] Failed to list conversations:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load conversation history." });
    }
}

export async function getMentorConversation(req, res) {
    try {
        const { conversationId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({ success: false, message: "Invalid conversation ID." });
        }
        const conversation = await CareerMentorConversation.findOne({
            _id: conversationId,
            studentId: req.user.id
        }).lean();
        if (!conversation) {
            return res.status(404).json({ success: false, message: "Conversation not found." });
        }
        return res.status(200).json({
            success: true,
            conversation: {
                _id: conversation._id,
                title: conversation.title,
                messages: conversation.messages || [],
                createdAt: conversation.createdAt,
                lastMessageAt: conversation.lastMessageAt
            }
        });
    } catch (error) {
        console.error("[CareerMentor] Failed to load conversation:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load this conversation." });
    }
}

export async function chatWithMentor(req, res) {
    try {
        const message = String(req.body?.message || "").trim();
        let conversation;
        const conversationId = req.body?.conversationId;

        if (conversationId) {
            if (!mongoose.Types.ObjectId.isValid(String(conversationId))) {
                return res.status(400).json({ success: false, message: "Invalid conversation ID." });
            }
            conversation = await CareerMentorConversation.findOne({
                _id: conversationId,
                studentId: req.user.id
            });
            if (!conversation) {
                return res.status(404).json({ success: false, message: "Conversation not found." });
            }
        } else {
            conversation = new CareerMentorConversation({
                studentId: req.user.id,
                title: message.slice(0, 80) || "New conversation"
            });
        }

        const history = (conversation.messages || []).slice(-12).map(item => ({
            role: item.role,
            content: item.content
        }));
        const result = await generateMentorReply(req.user.id, message, history);

        conversation.messages.push({ role: "user", content: message });
        conversation.messages.push({ role: "assistant", content: result.reply, model: result.model });
        conversation.lastMessageAt = new Date();
        if (conversation.messages.length > 40) {
            conversation.messages = conversation.messages.slice(-40);
        }
        await conversation.save();

        return res.status(200).json({
            success: true,
            conversationId: conversation._id,
            reply: result.reply,
            model: result.model,
            contextCoverage: result.contextCoverage,
            retrievedKnowledgeCount: result.retrievedKnowledgeCount ?? 0
        });
    } catch (error) {
        console.error("[CareerMentor] Chat request failed:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to generate a career mentor response."
        });
    }
}
