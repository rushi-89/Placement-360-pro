
import express from "express";

import {
    registerStudent,
    loginUser,
    changePassword,
    setStudentPassword,
    forgotStudentPassword,
    resetStudentPassword
} from "../controllers/authController.js";

import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Student Registration
router.post("/register", registerStudent);

// Login
router.post("/login", loginUser);

// Set password using invitation token
router.post("/set-password", setStudentPassword);

// Student password recovery
router.post("/forgot-password", forgotStudentPassword);
router.post("/reset-password", resetStudentPassword);

// Verify logged-in user
router.get("/profile", protect, (req, res) => {
    res.status(200).json({
        message: "Authentication successful",
        user: req.user
    });
});

// Change Password
router.put(
    "/change-password",
    protect,
    authorize("student", "faculty", "placementOfficer"),
    changePassword
);

// Placement Officer / Admin only
router.get(
    "/admin-test",
    protect,
    authorize("admin"),
    (req, res) => {
        res.status(200).json({
            message: "Admin access granted"
        });
    }
);

export default router;
