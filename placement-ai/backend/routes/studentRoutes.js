
import express from "express";

import resumeUploadMiddleware from "../middleware/resumeUploadMiddleware.js";
import { getMyResumeJobMatches, createMyResumeJobMatch } from "../controllers/resumeJobMatchController.js";
import { getMyResumeImprovements, createMyResumeImprovement } from "../controllers/resumeImprovementController.js";
import { getMyResumeLearningPlans, createMyResumeLearningPlan } from "../controllers/resumeLearningPlanController.js";
import {
    getMyResumes,
    getMyResumeFile,
    uploadMyResume,
    activateMyResume,
    deleteMyActiveResume,
    deleteMyArchivedResume
} from "../controllers/resumeController.js";
import {
    createStudent,
    getStudentDashboard,
    getMyStudentProfile,
    updateStudentProfile,
    getStudentMentorFeedback,
    getStudentAcademicYear
} from "../controllers/studentController.js";

import { listTasks, createTask, updateTask, deleteTask } from "../controllers/plannerController.js";

import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", createStudent);

router.get(
    "/me/academic-year",
    protect,
    authorize("student"),
    getStudentAcademicYear
);

router.get(
    "/me/resumes",
    protect,
    authorize("student"),
    getMyResumes
);

router.post(
    "/me/resumes",
    protect,
    authorize("student"),
    resumeUploadMiddleware,
    uploadMyResume
);

router.get("/me/resumes/:resumeId/matches", protect, authorize("student"), getMyResumeJobMatches);
router.post("/me/resumes/:resumeId/matches", protect, authorize("student"), createMyResumeJobMatch);
router.get("/me/resumes/:resumeId/improvements", protect, authorize("student"), getMyResumeImprovements);
router.post("/me/resumes/:resumeId/improvements", protect, authorize("student"), createMyResumeImprovement);
router.get("/me/resumes/:resumeId/learning-roadmaps", protect, authorize("student"), getMyResumeLearningPlans);
router.post("/me/resumes/:resumeId/learning-roadmaps", protect, authorize("student"), createMyResumeLearningPlan);

router.get(
    "/me/resumes/:resumeId/file",
    protect,
    authorize("student"),
    getMyResumeFile
);

router.patch(
    "/me/resumes/:resumeId/activate",
    protect,
    authorize("student"),
    activateMyResume
);

router.delete(
    "/me/resumes/active",
    protect,
    authorize("student"),
    deleteMyActiveResume
);

router.delete(
    "/me/resumes/:resumeId",
    protect,
    authorize("student"),
    deleteMyArchivedResume
);

router.get(
    "/me/dashboard",
    protect,
    authorize("student"),
    getStudentDashboard
);

router.get(
    "/me/mentor-feedback",
    protect,
    authorize("student"),
    getStudentMentorFeedback
);

// Read the authenticated student's editable profile data.
router.get(
    "/me/profile",
    protect,
    authorize("student"),
    getMyStudentProfile
);

// Update student profile
router.put(
    "/me/profile",
    protect,
    authorize("student"),
    updateStudentProfile
);

// Study planner
router.get("/me/planner", protect, authorize("student"), listTasks);
router.post("/me/planner", protect, authorize("student"), createTask);
router.patch("/me/planner/:taskId", protect, authorize("student"), updateTask);
router.delete("/me/planner/:taskId", protect, authorize("student"), deleteTask);

export default router;
