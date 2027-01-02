import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
    launchExternalAptitudeTest,
    getMyExternalAptitudeAttempts,
    submitExternalAptitudeResult
} from "../controllers/externalAptitudeController.js";

const router = express.Router();

router.use(protect, authorize("student"));
router.get("/attempts", getMyExternalAptitudeAttempts);
router.post("/launch", launchExternalAptitudeTest);
router.patch("/attempts/:attemptId/result", submitExternalAptitudeResult);

export default router;
