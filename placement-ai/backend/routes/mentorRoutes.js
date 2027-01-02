import express from "express";
import { getMyCareerIntelligence, updateMyTargetRole } from "../ai-mentor/careerIntelligenceController.js";
import { getMyCareerPlan, generateMyCareerPlan, updateMyCareerPlanTask } from "../ai-mentor/careerPlannerController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
    getMyMentorContext,
    listMentorConversations,
    getMentorConversation,
    chatWithMentor
} from "../ai-mentor/mentorController.js";

const router = express.Router();

router.use(protect, authorize("student"));
router.get("/context", getMyMentorContext);
router.get("/intelligence", getMyCareerIntelligence);
router.patch("/target-role", updateMyTargetRole);
router.get("/career-plan", getMyCareerPlan);
router.post("/career-plan/generate", generateMyCareerPlan);
router.patch("/career-plan/tasks/:taskId", updateMyCareerPlanTask);
router.get("/conversations", listMentorConversations);
router.get("/conversations/:conversationId", getMentorConversation);
router.post("/chat", chatWithMentor);

export default router;
