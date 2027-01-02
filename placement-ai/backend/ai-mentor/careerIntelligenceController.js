import Student from "../models/Student.js";
import { getCareerIntelligence, ROLE_CATALOG } from "./careerIntelligenceService.js";
import { scheduleStudentKnowledgeReindex } from "./knowledgeIndexingService.js";

export async function getMyCareerIntelligence(req, res) {
    try {
        const intelligence = await getCareerIntelligence(req.user.id);
        return res.status(200).json({ success: true, intelligence });
    } catch (error) {
        console.error("[CareerIntelligence] Failed to build analysis:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to generate your career intelligence."
        });
    }
}

export async function updateMyTargetRole(req, res) {
    try {
        const targetRole = String(req.body?.targetRole || "").trim();
        const role = ROLE_CATALOG.find(item => item.title.toLowerCase() === targetRole.toLowerCase());
        if (!role) {
            return res.status(400).json({
                success: false,
                message: "Choose a target role from the available role list."
            });
        }
        await Student.findOneAndUpdate(
            { _id: req.user.id, role: "student" },
            { $set: { targetRole: role.title } },
            { new: true, runValidators: true }
        );
        scheduleStudentKnowledgeReindex(req.user.id, "target_role_updated");
        return res.status(200).json({ success: true, targetRole: role.title });
    } catch (error) {
        console.error("[CareerIntelligence] Failed to update target role:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update your target role." });
    }
}
