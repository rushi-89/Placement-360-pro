
import express from "express";

import {
    createStudent,
    getStudentDashboard,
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

// Update student profile
router.put(
    "/me/profile",
    protect,
    authorize("student"),
    updateStudentProfile
);

export default router;
