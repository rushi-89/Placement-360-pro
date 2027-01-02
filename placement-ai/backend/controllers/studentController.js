
import Student from "../models/Student.js";
import mongoose from "mongoose";
import Interview from "../models/Interview.js";
import { normalizeDepartment } from "../utils/departmentUtils.js";
import MentorFeedback from "../models/MentorFeedback.js";
import { classifyStudentAcademicYear } from "../utils/academicYear.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";
export const createStudent = async (req, res) => {
    try {
        const {
            name,
            email,
            skills,
            branch,
            graduationYear
        } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required."
            });
        }

        const existingStudent = await Student.findOne({ email });

        if (existingStudent) {
            return res.status(409).json({
                success: false,
                message: "Student already exists."
            });
        }

        const student = await Student.create({
            name,
            email,
            skills: skills || [],
            branch: normalizeDepartment(branch),
            graduationYear
        });
        scheduleStudentKnowledgeReindex(student._id, "student_created");

        return res.status(201).json({
            success: true,
            message: "Student created successfully!",
            student
        });

    } catch (error) {
        console.error("Student creation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create student."
        });
    }
};

export const getStudentDashboard = async (req, res) => {
    try {
const studentId = req.user.id;
        // Validate student ID
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        // Find student
        const student = await Student.findById(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        // Fetch all interviews of this student
        const interviews = await Interview.find({ studentId })
            .sort({ createdAt: -1 });

        // Get completed interviews
        const completedInterviews = interviews.filter(
            interview => interview.completed
        );

        // Collect all individual evaluation scores
        const scores = completedInterviews.flatMap(interview =>
            interview.history.map(item => item.evaluation?.score)
                .filter(score => typeof score === "number")
        );

        // Calculate overall average score
        const averageScore = scores.length
            ? Number(
                (scores.reduce((sum, score) => sum + score, 0) / scores.length)
                    .toFixed(2)
              )
            : 0;

        const academic = classifyStudentAcademicYear(student.graduationYear);
        const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };

        return res.status(200).json({
            success: true,

            student: {
                name: student.name,
                email: student.email,
                branch: student.branch,
                graduationYear: student.graduationYear,
                cgpa: student.cgpa,
                twelfthPercentage: student.twelfthPercentage ?? null,
                skills: student.skills,
                resumeSkills: student.resumeSkills || [],
                githubSkills: student.githubSkills || [],
                activeResumeId: student.activeResumeId || null,
                academicYearInfo: {
                    status: academic.status,
                    yearOfStudy: academic.yearOfStudy,
                    yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                    academicYear: academic.academicYear.label
                }
            },

            dashboard: {
                totalInterviews: interviews.length,
                completedInterviews: completedInterviews.length,
                averageScore,
                totalQuestionsAttempted: scores.length
            },

            recentInterviews: interviews.slice(0, 5).map(interview => ({
                interviewId: interview._id,
                role: interview.role,
                averageScore: interview.averageScore,
                completed: interview.completed,
                totalQuestions: interview.totalQuestions,
                questionsAttempted: interview.history.length,
                createdAt: interview.createdAt
            }))
        });

    } catch (error) {
        console.error("Student dashboard error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student dashboard."
        });
    }
};

export const getMyStudentProfile = async (req, res) => {
    try {
        const studentId = req.user.id;
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const student = await Student.findById(studentId).select(
            "name email collegeName +photo branch graduationYear cgpa twelfthPercentage skills platforms resumeSkills githubSkills activeResumeId"
        );
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found." });
        }

        return res.status(200).json({
            success: true,
            student: {
                name: student.name,
                email: student.email,
                collegeName: student.collegeName || "",
                photo: student.photo || "",
                branch: student.branch,
                graduationYear: student.graduationYear,
                cgpa: student.cgpa,
                twelfthPercentage: student.twelfthPercentage ?? null,
                skills: student.skills || [],
                platforms: student.platforms || [],
                resumeSkills: student.resumeSkills || [],
                activeResumeId: student.activeResumeId || null
            }
        });
    } catch (error) {
        console.error("Get student profile error:", error);
        return res.status(500).json({ success: false, message: "Unable to load student profile." });
    }
};

export const updateStudentProfile = async (req, res) => {
    try {
        const studentId = req.user.id;

        const { name, cgpa, twelfthPercentage, skills, platforms, collegeName, photo } = req.body;

        if (req.body.branch !== undefined || req.body.graduationYear !== undefined) {
            return res.status(403).json({
                success: false,
                message: "Branch and graduation year are maintained by the Placement Office. Please contact them to correct academic information."
            });
        }

        // Validate student ID
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        // Find student
        const student = await Student.findById(studentId).select("+photo");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        // Update only the fields provided
        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty."
                });
            }
            student.name = name.trim();
        }

        if (collegeName !== undefined) {
            if (typeof collegeName !== "string" || collegeName.trim().length > 150) {
                return res.status(400).json({ success: false, message: "College name must be 150 characters or fewer." });
            }
            student.collegeName = collegeName.trim();
        }

        if (photo !== undefined) {
            if (typeof photo !== "string" || photo.length > 90000 ||
                (photo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
                return res.status(400).json({ success: false, message: "Upload a small JPG, PNG or WebP photo." });
            }
            student.photo = photo;
        }

        if (cgpa !== undefined) {
            const value = cgpa === null || cgpa === "" ? null : Number(cgpa);
            if (value !== null && (!Number.isFinite(value) || value < 0 || value > 10)) {
                return res.status(400).json({ success: false, message: "CGPA must be a number between 0 and 10." });
            }
            student.cgpa = value;
        }

        if (twelfthPercentage !== undefined) {
            const value = twelfthPercentage === null || twelfthPercentage === "" ? null : Number(twelfthPercentage);
            if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
                return res.status(400).json({ success: false, message: "12th percentage must be a number between 0 and 100." });
            }
            student.twelfthPercentage = value;
        }

        if (skills !== undefined) {
            if (!Array.isArray(skills) ||
                !skills.every(skill => typeof skill === "string")) {
                return res.status(400).json({
                    success: false,
                    message: "Skills must be an array of strings."
                });
            }

            // The profile editor submits the combined skill list. Remove the
            // active resume-derived entries before saving manual skills so a later
            // resume switch can replace them cleanly.
            const managedSkillKeys = new Set([
                ...(student.resumeSkills || []),
                ...(student.githubSkills || [])
            ].map(skill => String(skill).trim().toLowerCase()));
            student.manualSkills = [...new Set(skills
                .map(skill => skill.trim())
                .filter(skill => skill && !managedSkillKeys.has(skill.toLowerCase())))];
            student.skills = [...new Set([
                ...student.manualSkills,
                ...(student.resumeSkills || [])
            ])];
        }

        if (platforms !== undefined) {
            if (!Array.isArray(platforms) || platforms.length > 20) {
                return res.status(400).json({
                    success: false,
                    message: "Add up to 20 platform links."
                });
            }

            const normalizedPlatforms = [];
            const seenNames = new Set();
            for (const item of platforms) {
                const platformName = String(item?.platformName || "").trim();
                const profileUrl = String(item?.profileUrl || "").trim();
                if (!platformName || platformName.length > 60 || !profileUrl || profileUrl.length > 2048) {
                    return res.status(400).json({
                        success: false,
                        message: "Each platform needs a name and a valid profile URL."
                    });
                }

                let parsedUrl;
                try {
                    parsedUrl = new URL(profileUrl);
                } catch {
                    return res.status(400).json({
                        success: false,
                        message: "Enter a valid platform profile URL."
                    });
                }
                if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                    return res.status(400).json({
                        success: false,
                        message: "Platform URLs must start with http:// or https://."
                    });
                }

                const key = platformName.toLowerCase();
                if (seenNames.has(key)) {
                    return res.status(400).json({
                        success: false,
                        message: "Each platform can only be added once."
                    });
                }
                seenNames.add(key);
                normalizedPlatforms.push({ platformName, profileUrl: parsedUrl.toString() });
            }
            student.platforms = normalizedPlatforms;
        }

        await student.save();
        scheduleStudentKnowledgeReindex(student._id, "profile_updated");

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully!",
            student: {
                name: student.name,
                email: student.email,
                collegeName: student.collegeName || "",
                photo: student.photo || "",
                branch: student.branch,
                graduationYear: student.graduationYear,
                cgpa: student.cgpa,
                skills: student.skills,
                platforms: student.platforms || [],
                manualSkills: student.manualSkills || [],
                resumeSkills: student.resumeSkills || [],
                githubSkills: student.githubSkills || [],
                activeResumeId: student.activeResumeId || null
            }
        });

    } catch (error) {
        console.error("Profile update error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update profile."
        });
    }
};


export const getStudentMentorFeedback = async (req, res) => {
    try {
        const studentId = req.user.id;
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const student = await Student.findById(studentId).select("_id role");
        if (!student || student.role !== "student") {
            return res.status(404).json({ success: false, message: "Student profile not found." });
        }

        const feedback = await MentorFeedback.find({ studentId: student._id })
            .populate("facultyId", "name")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ success: true, count: feedback.length, feedback });
    } catch (error) {
        console.error("Student mentoring feedback error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve mentoring feedback."
        });
    }
};


// Resolve the student's year from the server-managed graduation year.
export const getStudentAcademicYear = async (req, res) => {
    try {
        const studentId = req.user.id;
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const student = await Student.findById(studentId).select("name email branch graduationYear role");
        if (!student || student.role !== "student") {
            return res.status(404).json({ success: false, message: "Student not found." });
        }

        const academicYear = classifyStudentAcademicYear(student.graduationYear);
        return res.status(200).json({
            success: true,
            student: {
                name: student.name,
                email: student.email,
                branch: student.branch || "",
                graduationYear: student.graduationYear || null
            },
            academicYear
        });
    } catch (error) {
        console.error("Student academic year lookup error:", error);
        return res.status(500).json({ success: false, message: "Unable to determine your academic year." });
    }
};
