import Student from "../models/Student.js";
import Resume from "../models/Resume.js";
import { classifyStudentAcademicYear } from "../utils/academicYear.js";

// Server-side safety net for interview APIs. The web app also enforces this
// requirement at the route gate, but clients must not be able to bypass it.
export const requirePlacementResume = async (req, res, next) => {
    try {
        if (req.user?.role !== "student") return next();

        const student = await Student.findById(req.user.id)
            .select("graduationYear activeResumeId role");
        if (!student || student.role !== "student") {
            return res.status(404).json({ success: false, message: "Student account not found." });
        }

        const academic = classifyStudentAcademicYear(student.graduationYear);
        if (![3, 4].includes(Number(academic.yearOfStudy))) return next();

        const activeResume = await Resume.exists({
            studentId: student._id,
            status: "analyzed",
            $or: [
                ...(student.activeResumeId ? [{ _id: student.activeResumeId }] : []),
                { isCurrent: true }
            ]
        });

        if (!activeResume) {
            return res.status(403).json({
                success: false,
                code: "RESUME_REQUIRED",
                message: "Upload and analyse a resume before starting or accessing AI interview preparation."
            });
        }

        return next();
    } catch (error) {
        console.error("Placement resume requirement check failed:", error);
        return res.status(503).json({
            success: false,
            message: "Unable to verify your resume requirement. Please try again."
        });
    }
};
