import express from "express";
import {
    importStudents,
    previewStudents,
    createStudent,
    getPlacementDashboardStats,
    getPlacementStudents,
    updateStudentAcademicInfo,
    updateStudentStatus,
    resendStudentInvitation,
    getStudentPerformanceAnalytics,
    getTopPerformingStudents,
    getBranchPerformanceAnalytics,
    createFaculty,
    getFaculty,
    updateFaculty,
    getFacultyDashboard,
    getFacultyStudentPerformance,
    createFacultyMentorFeedback,
    updateFacultyMentorFeedbackStatus,
    createPlacementDrive,
    getPlacementDrives,
    updatePlacementDrive,
    getStudentPlacementDrives,
    applyToPlacementDrive,
} from "../controllers/placementController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.get("/dashboard-stats", protect, authorize("placementOfficer", "admin"), getPlacementDashboardStats);
router.get("/students", protect, authorize("placementOfficer", "admin"), getPlacementStudents);
router.post("/students", protect, authorize("placementOfficer", "admin"), createStudent);
router.patch("/students/:id/academic-info", protect, authorize("placementOfficer", "admin"), updateStudentAcademicInfo);
router.patch("/students/:id/status", protect, authorize("placementOfficer", "admin"), updateStudentStatus);
router.post("/students/:id/resend-invitation", protect, authorize("placementOfficer", "admin"), resendStudentInvitation);
router.post("/preview-students", protect, authorize("placementOfficer", "admin"), upload.single("file"), previewStudents);
router.post("/import-students", protect, authorize("placementOfficer", "admin"), upload.single("file"), importStudents);
router.get("/performance-analytics", protect, authorize("placementOfficer", "admin"), getStudentPerformanceAnalytics);
router.get("/top-performing-students", protect, authorize("placementOfficer", "admin"), getTopPerformingStudents);
router.get("/branch-performance", protect, authorize("placementOfficer", "admin"), getBranchPerformanceAnalytics);

router.post("/drives", protect, authorize("placementOfficer", "admin"), createPlacementDrive);
router.get("/drives", protect, authorize("placementOfficer", "admin"), getPlacementDrives);
router.patch("/drives/:id", protect, authorize("placementOfficer", "admin"), updatePlacementDrive);
router.get("/student/drives", protect, authorize("student"), getStudentPlacementDrives);
router.post("/student/drives/:id/apply", protect, authorize("student"), applyToPlacementDrive);

router.post("/faculty", protect, authorize("placementOfficer", "admin"), createFaculty);
router.get("/faculty", protect, authorize("placementOfficer", "admin"), getFaculty);
router.patch("/faculty/:id", protect, authorize("placementOfficer", "admin"), updateFaculty);
router.get("/faculty/dashboard", protect, authorize("faculty"), getFacultyDashboard);
router.get("/faculty/students/:studentId/performance", protect, authorize("faculty"), getFacultyStudentPerformance);
router.post("/faculty/students/:studentId/feedback", protect, authorize("faculty"), createFacultyMentorFeedback);
router.patch("/faculty/students/:studentId/feedback/:feedbackId/status", protect, authorize("faculty"), updateFacultyMentorFeedbackStatus);

export default router;
