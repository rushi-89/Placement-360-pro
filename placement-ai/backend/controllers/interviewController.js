
import mongoose from "mongoose";

import { startInterview, submitAnswer } from "../adaptiveInterview.js";
import { analyzeSkillGaps } from "../skillGapAnalyzer.js";
import { generateLearningRoadmap } from "../learningRoadmapGenerator.js";

import Student from "../models/Student.js";
import Interview from "../models/Interview.js";
import { getDepartmentInterviewProfile } from "../departmentInterviewProfiles.js";


export async function createInterview(req, res) {
    try {
        const {
    role,
    skills,
    difficulty = "medium",
    totalQuestions = 5
} = req.body;

const studentId = req.user.id;

        // Validate student ID
        if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({
                success: false,
                message: "A valid student ID is required."
            });
        }

        // Check whether student exists
        const student = await Student.findById(studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        // The student's saved branch is authoritative; never trust a client-supplied department.
        const departmentProfile = getDepartmentInterviewProfile(student.branch);
        if (!departmentProfile) {
            return res.status(400).json({
                success: false,
                message: "Your profile branch is missing or not supported for AI interviews. Please update your branch in My Profile or contact your placement office."
            });
        }

        const requestedSkills = Array.isArray(skills)
            ? skills.map(skill => String(skill).trim()).filter(Boolean)
            : [];
        const selectedSkills = requestedSkills.length
            ? departmentProfile.skills.filter(skill => requestedSkills.some(requested => requested.toLowerCase() === skill.toLowerCase())).slice(0, 15)
            : departmentProfile.skills.slice(0, 8);
        const requestedRole = String(role || "").trim();
        const selectedRole = departmentProfile.roles.find(option => option.toLowerCase() === requestedRole.toLowerCase())
            || departmentProfile.roles[0];

        // Validate interview details
        if (!selectedRole || selectedSkills.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Role and skills are required."
            });
        }

        if (
            !Number.isInteger(totalQuestions) ||
            totalQuestions < 1 ||
            totalQuestions > 20
        ) {
            return res.status(400).json({
                success: false,
                message: "Total questions must be between 1 and 20."
            });
        }

        // Start AI interview
        const interviewSession = await startInterview({
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            difficulty,
            totalQuestions
        });

        // Save interview in MongoDB
        const newInterview = await Interview.create({
            studentId,
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            currentQuestion: interviewSession.currentQuestion,
            currentDifficulty: interviewSession.currentDifficulty,
            totalQuestions,
            questions: [interviewSession.currentQuestion],
            history: [],
            completed: false
        });

        return res.status(201).json({
            success: true,
            message: "Interview started successfully!",
            interviewId: newInterview._id,
            role: selectedRole,
            department: departmentProfile.department,
            totalQuestions,
            question: newInterview.currentQuestion
        });

    } catch (error) {
        console.error("Create Interview Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to start interview.",
            error: error.message
        });
    }
}


export async function submitInterviewAnswer(req, res) {
    try {
        const { interviewId, answer } = req.body;

        if (!interviewId || !answer) {
            return res.status(400).json({
                success: false,
                message: "Interview ID and answer are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(interviewId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview ID."
            });
        }

        // Retrieve interview from MongoDB
        const savedInterview = await Interview.findById(interviewId);

        if (!savedInterview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found."
            });
        }
        if (savedInterview.studentId.toString() !== req.user.id) {
    return res.status(403).json({
        success: false,
        message: "You are not authorized to access this interview."
    });
}

        if (savedInterview.completed) {
            return res.status(400).json({
                success: false,
                message: "This interview is already completed."
            });
        }

        // Reconstruct the session expected by adaptiveInterview.js
        const interviewSession = {
            role: savedInterview.role,
            department: savedInterview.department,
            skills: savedInterview.skills,
            currentDifficulty: savedInterview.currentDifficulty,
            currentQuestion: savedInterview.currentQuestion,
            history: savedInterview.history,
            totalQuestions: savedInterview.totalQuestions
        };

        // Evaluate answer and generate next question
    const result = await submitAnswer(interviewSession, answer);
    console.log("History after evaluation:",
    interviewSession.history
);

console.log("History length:",
    interviewSession.history.length
);
    



// Update interview session details
savedInterview.currentQuestion = interviewSession.currentQuestion;
savedInterview.currentDifficulty = interviewSession.currentDifficulty;
savedInterview.completed = result.completed;

// Save the next question
if (result.nextQuestion) {
    savedInterview.questions.push(result.nextQuestion);
}

// Calculate average score
const totalScore = savedInterview.history.reduce(
    (sum, item) => sum + item.evaluation.score,
    0
);

savedInterview.averageScore =
    totalScore / savedInterview.history.length;
    console.log("History before MongoDB save:",
    savedInterview.history
);
console.log("History before MongoDB save:",
    savedInterview.history
);

await savedInterview.save();

const verifiedInterview = await Interview.findById(interviewId).lean();

console.log(
    "History actually stored in MongoDB:",
    verifiedInterview.history
);

console.log("History after MongoDB save:",
    savedInterview.history
);

        return res.status(200).json({
            success: true,
            message: "Answer evaluated successfully!",
            evaluation: result.evaluation,
            nextQuestion: result.nextQuestion,
            nextDifficulty: result.nextDifficulty,
            completed: result.completed
        });

    } catch (error) {
        console.error("Submit Answer Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to evaluate answer.",
            error: error.message
        });
    }
}


export async function analyzeInterview(req, res) {
    try {
        const { interviewId } = req.body;

        if (!interviewId) {
            return res.status(400).json({
                success: false,
                message: "Interview ID is required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(interviewId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview ID."
            });
        }

        // Retrieve interview from MongoDB
        const interview = await Interview.findById(interviewId);

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found."
            });
        }
        if (interview.studentId.toString() !== req.user.id) {
    return res.status(403).json({
        success: false,
        message: "You are not authorized to access this interview."
    });
}

        if (!interview.history || interview.history.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No interview answers available for analysis."
            });
        }

        // Analyze interview history
        const analysis = await analyzeSkillGaps(interview.history, interview.department);

        return res.status(200).json({
            success: true,
            message: "Interview analysis generated successfully!",
            totalQuestionsAttempted: interview.history.length,
            analysis
        });

    } catch (error) {
        console.error("Interview Analysis Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to analyze interview.",
            error: error.message
        });
    }
}


export async function generateRoadmap(req, res) {
    try {
        const {
            interviewId,
            durationDays = 7
        } = req.body;

        if (!interviewId) {
            return res.status(400).json({
                success: false,
                message: "Interview ID is required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(interviewId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview ID."
            });
        }

        if (
            !Number.isInteger(durationDays) ||
            durationDays < 1 ||
            durationDays > 30
        ) {
            return res.status(400).json({
                success: false,
                message: "Duration must be between 1 and 30 days."
            });
        }

        // Retrieve interview from MongoDB
        const interview = await Interview.findById(interviewId);

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found."
            });
        }
        if (interview.studentId.toString() !== req.user.id) {
    return res.status(403).json({
        success: false,
        message: "You are not authorized to access this interview."
    });
}

        if (!interview.history || interview.history.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Complete an interview before generating a roadmap."
            });
        }

        // Generate skill analysis
        const skillAnalysis = await analyzeSkillGaps(interview.history, interview.department);

        // Generate personalized roadmap
        const roadmap = await generateLearningRoadmap({
            role: interview.role,
            department: interview.department,
            skills: interview.skills,
            skillAnalysis,
            durationDays
        });

        return res.status(200).json({
            success: true,
            message: "Learning roadmap generated successfully!",
            interviewId,
            roadmap
        });

    } catch (error) {
        console.error("Roadmap Generation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate learning roadmap.",
            error: error.message
        });
    }
}

export const getInterviewResult = async (req, res) => {
    try {
        const { interviewId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(interviewId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid interview ID."
            });
        }

        const interview = await Interview.findById(interviewId)
            .populate("studentId", "name email branch graduationYear");

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found."
            });
        }
        if (interview.studentId._id.toString() !== req.user.id) {
    return res.status(403).json({
        success: false,
        message: "You are not authorized to access this interview."
    });
}

        return res.status(200).json({
            success: true,
            interview
        });

    } catch (error) {
        console.error("Get interview result error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve interview result."
        });
    }
};

export async function getInterviewHistory(req, res) {
    try {
        const interviews = await Interview.find({
            studentId: req.user.id
        })
            .sort({ createdAt: -1 })
            .select(
                "role department skills averageScore completed totalQuestions history createdAt"
            );

        return res.status(200).json({
            success: true,
            totalInterviews: interviews.length,
            interviews
        });
    } catch (error) {
        console.error("Interview History Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch interview history."
        });
    }
}
