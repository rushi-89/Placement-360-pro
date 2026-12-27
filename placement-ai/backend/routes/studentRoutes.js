
import express from "express";

import resumeUploadMiddleware from "../middleware/resumeUploadMiddleware.js";
import {
    getMyResumes,
    uploadMyResume,
    activateMyResume
} from "../controllers/resumeController.js";
import {
    createStudent,
    getStudentDashboard,
    getMyStudentProfile,
    updateStudentProfile,
    getStudentMentorFeedback,
    getStudentAcademicYear
} from "../controllers/studentController.js";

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

router.patch(
    "/me/resumes/:resumeId/activate",
    protect,
    authorize("student"),
    activateMyResume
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

export default router;
