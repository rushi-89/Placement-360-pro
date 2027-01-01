import { buildStudentContext } from "./studentContextService.js";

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
