import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
    startGithubConnection,
    completeGithubConnection,
    getGithubIntegrationStatus,
    syncGithubRepositories,
    disconnectGithubAccount
} from "../controllers/githubIntegrationController.js";

const router = express.Router();

router.get("/callback", completeGithubConnection);
router.get("/connect", protect, authorize("student"), startGithubConnection);
router.get("/status", protect, authorize("student"), getGithubIntegrationStatus);
router.post("/sync", protect, authorize("student"), syncGithubRepositories);
router.delete("/disconnect", protect, authorize("student"), disconnectGithubAccount);

export default router;
