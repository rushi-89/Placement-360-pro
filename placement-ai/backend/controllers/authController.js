
import Student from "../models/Student.js";
import Faculty from "../models/Faculty.js";
import PlacementOfficer from "../models/PlacementOfficer.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "crypto";
import { sendPasswordResetEmail } from "../config/emailService.js";
import { normalizeDepartment } from "../utils/departmentUtils.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";

// Student Registration
export const registerStudent = async (req, res) => {
    try {
        const { name, email, password, branch, graduationYear, skills } = req.body;

        // Validate required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email and password are required"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters long"
            });
        }

        // Check whether email already exists
        const normalizedEmail = email.toLowerCase().trim();
        const existingStudent = await Student.findOne({ email: normalizedEmail });
        const existingFaculty = await Faculty.findOne({ email: normalizedEmail });
        const existingPlacementOfficer = await PlacementOfficer.findOne({ email: normalizedEmail });

        if (existingStudent || existingFaculty || existingPlacementOfficer) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create student
        const student = await Student.create({
            name,
            email,
            password: hashedPassword,
            branch: normalizeDepartment(branch),
            graduationYear,
            skills,
            role: "student"
        });
        scheduleStudentKnowledgeReindex(student._id, "student_registered");

        return res.status(201).json({
            message: "Student registered successfully",
            student: {
                id: student._id,
                name: student.name,
                email: student.email,
                role: student.role
            }
        });

    } catch (error) {
        console.error("Registration error:", error);

        return res.status(500).json({
            message: "Server error during registration"
        });
    }
};

// Student / Faculty / Admin Login
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Find user and explicitly include password
        const normalizedEmail = email.toLowerCase().trim();
        const user = await Faculty.findOne({ email: normalizedEmail }).select("+password")
            || await PlacementOfficer.findOne({ email: normalizedEmail }).select("+password")
            || await Student.findOne({ email: normalizedEmail }).select("+password");

        console.log("USER FOUND:", !!user);
console.log("EMAIL:", user?.email);
console.log("HASH EXISTS:", !!user?.password);
console.log("HASH LENGTH:", user?.password?.length);

        if (!user || !user.password) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Verify password
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );
console.log("PASSWORD MATCH:", isMatch);
        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }
        // Check account status
        if (user.isActive === false) {
            return res.status(403).json({
                message: "Your account is not activated"
            });
        }




        // Generate JWT token
        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );
        
        const testDecoded = jwt.verify(
    token,
    process.env.JWT_SECRET
);



        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                branch: user.branch,
                graduationYear: user.graduationYear,
                cgpa: user.cgpa,
                skills: user.skills
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "Server error during login"
        });
    }
};

export const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Current password and new password are required."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 6 characters long."
            });
        }

        const accountModel = req.user.role === "faculty" ? Faculty
            : req.user.role === "placementOfficer" ? PlacementOfficer : Student;
        const student = await accountModel.findById(req.user.id).select("+password");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            student.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        const samePassword = await bcrypt.compare(
            newPassword,
            student.password
        );

        if (samePassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from the current password."
            });
        }

        student.password = await bcrypt.hash(newPassword, 10);

        await student.save();

        return res.status(200).json({
            success: true,
            message: "Password changed successfully."
        });

    } catch (error) {
        console.error("Change password error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to change password."
        });
    }
};

export const setStudentPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                success: false,
                message: "Token and password are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        // Hash the received token
        const tokenHash = createHash("sha256")
            .update(token)
            .digest("hex");

        const student = await Faculty.findOne({
            activationTokenHash: tokenHash, activationTokenExpires: { $gt: new Date() }, isActive: true
        }).select("+activationTokenHash +activationTokenExpires +password")
            || await PlacementOfficer.findOne({
                activationTokenHash: tokenHash, activationTokenExpires: { $gt: new Date() }, isActive: true
            }).select("+activationTokenHash +activationTokenExpires +password")
            || await Student.findOne({
                activationTokenHash: tokenHash, activationTokenExpires: { $gt: new Date() },
                role: "student", isActive: true
            }).select("+activationTokenHash +activationTokenExpires +password");

        if (!student) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired activation link."
            });
        }

        // Set invited account password (student or faculty)
        student.password = await bcrypt.hash(password, 10);

        // Make invitation token unusable
        student.activationTokenHash = undefined;
        student.activationTokenExpires = undefined;

        await student.save();

        return res.status(200).json({
            success: true,
            message: "Password created successfully. You can now log in."
        });

    } catch (error) {
        console.error("Set Student Password Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to set password."
        });
    }
};


// Request a password-reset email for an active student account.
// The response is intentionally identical whether or not the email exists.
export const forgotStudentPassword = async (req, res) => {
    const genericMessage = "If an active account exists for that email, a password-reset link has been sent.";

    try {
        const email = String(req.body.email || "").trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(200).json({ success: true, message: genericMessage });
        }

        const student = await Faculty.findOne({ email, isActive: true })
            .select("+passwordResetTokenHash +passwordResetExpires")
            || await PlacementOfficer.findOne({ email, isActive: true })
                .select("+passwordResetTokenHash +passwordResetExpires")
            || await Student.findOne({ email, role: "student", isActive: true })
                .select("+passwordResetTokenHash +passwordResetExpires");

        if (student) {
            const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
            if (!frontendUrl) {
                console.error("Forgot password: FRONTEND_URL is not configured.");
                return res.status(200).json({ success: true, message: genericMessage });
            }

            const resetToken = randomBytes(32).toString("hex");
            student.passwordResetTokenHash = createHash("sha256")
                .update(resetToken)
                .digest("hex");
            student.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
            await student.save();

            try {
                await sendPasswordResetEmail({
                    email: student.email,
                    name: student.name,
                    resetUrl: `${frontendUrl}/reset-password?token=${resetToken}`
                });
            } catch (emailError) {
                student.passwordResetTokenHash = undefined;
                student.passwordResetExpires = undefined;
                await student.save();
                console.error("Forgot password email failed:", emailError);
            }
        }

        return res.status(200).json({ success: true, message: genericMessage });
    } catch (error) {
        console.error("Forgot student password error:", error);
        return res.status(200).json({ success: true, message: genericMessage });
    }
};

// Complete a password reset with a valid, single-use, unexpired token.
export const resetStudentPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                success: false,
                message: "Reset token and new password are required."
            });
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        if (!/^[a-f0-9]{64}$/i.test(String(token))) {
            return res.status(400).json({
                success: false,
                message: "This password-reset link is invalid or has expired."
            });
        }

        const tokenHash = createHash("sha256").update(token).digest("hex");
        const student = await Faculty.findOne({
            passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() }, isActive: true
        }).select("+passwordResetTokenHash +passwordResetExpires +password")
            || await PlacementOfficer.findOne({
                passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() }, isActive: true
            }).select("+passwordResetTokenHash +passwordResetExpires +password")
            || await Student.findOne({
                passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() },
                role: "student", isActive: true
            }).select("+passwordResetTokenHash +passwordResetExpires +password");

        if (!student) {
            return res.status(400).json({
                success: false,
                message: "This password-reset link is invalid or has expired."
            });
        }

        student.password = await bcrypt.hash(password, 10);
        student.passwordResetTokenHash = undefined;
        student.passwordResetExpires = undefined;
        await student.save();

        return res.status(200).json({
            success: true,
            message: "Password reset successfully. You can now sign in with your new password."
        });
    } catch (error) {
        console.error("Reset student password error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to reset your password. Please try again."
        });
    }
};
