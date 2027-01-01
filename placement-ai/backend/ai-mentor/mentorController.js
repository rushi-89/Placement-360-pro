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

export async function chatWithMentor(req, res) {
    try {
        const result = await generateMentorReply(req.user.id, req.body?.message);
        return res.status(200).json({
            success: true,
            reply: result.reply,
            model: result.model,
            contextCoverage: result.contextCoverage
        });
    } catch (error) {
        console.error("[CareerMentor] Chat request failed:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to generate a career mentor response."
        });
    }
}
