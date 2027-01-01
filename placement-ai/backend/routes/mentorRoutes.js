import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { getMyMentorContext } from "../ai-mentor/mentorController.js";

const router = express.Router();

router.use(protect, authorize("student"));
router.get("/context", getMyMentorContext);

export default router;
