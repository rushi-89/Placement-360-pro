
import express from "express";
import { requirePlacementResume } from "../middleware/requirePlacementResume.js";
import { getInterviewHistory } from "../controllers/interviewController.js";
import { startLiveKitVoiceInterview, finishLiveKitVoiceInterview } from "../controllers/livekitInterviewController.js";
import {
    createInterview,
    submitInterviewAnswer,
    analyzeInterview,
    generateRoadmap,
    getInterviewResult
} from "../controllers/interviewController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All interview routes require student authentication
router.use(protect, authorize("student"), requirePlacementResume);
router.get("/history", getInterviewHistory);
router.post("/start", createInterview);
router.post("/voice/start", startLiveKitVoiceInterview);
router.post("/voice/:interviewId/finish", finishLiveKitVoiceInterview);
router.post("/answer", submitInterviewAnswer);
router.post("/analyze", analyzeInterview);
router.post("/roadmap", generateRoadmap);
router.get("/:interviewId", getInterviewResult);

export default router;
