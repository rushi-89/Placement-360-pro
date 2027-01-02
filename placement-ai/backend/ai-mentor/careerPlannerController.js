import { generateCareerPlan, getCareerPlan, updateCareerPlanTask } from "./careerPlannerService.js";

export async function getMyCareerPlan(req, res) {
    try {
        const roadmap = await getCareerPlan(req.user.id);
        return res.status(200).json({ success: true, roadmap });
    } catch (error) {
        console.error("[CareerPlanner] Failed to load roadmap:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load your career roadmap." });
    }
}

export async function generateMyCareerPlan(req, res) {
    try {
        const roadmap = await generateCareerPlan(req.user.id);
        return res.status(200).json({ success: true, roadmap });
    } catch (error) {
        console.error("[CareerPlanner] Failed to generate roadmap:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to generate your career roadmap."
        });
    }
}

export async function updateMyCareerPlanTask(req, res) {
    try {
        const roadmap = await updateCareerPlanTask(req.user.id, req.params.taskId, req.body?.status);
        return res.status(200).json({ success: true, roadmap });
    } catch (error) {
        console.error("[CareerPlanner] Failed to update task:", error.message);
        return res.status(error.status || 500).json({
            success: false,
            message: error.status ? error.message : "Unable to update this task."
        });
    }
}
