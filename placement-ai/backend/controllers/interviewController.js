
import mongoose from "mongoose";

import { startInterview, submitAnswer } from "../adaptiveInterview.js";
import { analyzeSkillGaps } from "../skillGapAnalyzer.js";
import { generateLearningRoadmap } from "../learningRoadmapGenerator.js";
import { evaluateAnswer } from "../answerEvaluator.js";

import Student from "../models/Student.js";
import Interview from "../models/Interview.js";
import Resume from "../models/Resume.js";
import { buildResumeInterviewContext } from "../utils/resumeInterviewContext.js";
import { getDepartmentInterviewProfile } from "../departmentInterviewProfiles.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";

const scoreSummary = (entry) => ({
    topic: String(entry?.evaluation?.assessedSkill || entry?.question?.topic || "General").slice(0, 100),
    evaluation: {
        score: Number(entry?.evaluation?.score) || 0,
        technicalSkillsScore: Number(entry?.evaluation?.technicalSkillsScore) || 0,
        communicationScore: Number(entry?.evaluation?.communicationScore ?? entry?.evaluation?.communication ?? entry?.evaluation?.clarity) || 0,
        correctness: Number(entry?.evaluation?.correctness) || 0,
        understanding: Number(entry?.evaluation?.understanding) || 0,
        completeness: Number(entry?.evaluation?.completeness) || 0,
        clarity: Number(entry?.evaluation?.clarity) || 0,
        communication: Number(entry?.evaluation?.communicationScore ?? entry?.evaluation?.communication ?? entry?.evaluation?.clarity) || 0,
        assessedSkill: String(entry?.evaluation?.assessedSkill || entry?.question?.topic || "General").slice(0, 100),
        strengths: Array.isArray(entry?.evaluation?.strengths) ? entry.evaluation.strengths.slice(0, 5) : [],
        missingConcepts: Array.isArray(entry?.evaluation?.missingConcepts) ? entry.evaluation.missingConcepts.slice(0, 5) : [],
        feedback: String(entry?.evaluation?.feedback || "").slice(0, 500),
        nextTopic: String(entry?.evaluation?.nextTopic || "").slice(0, 100)
    }
});

const averageMetric = (history, field) => {
    if (!history.length) return 0;
    return Math.round(history.reduce((sum, item) => sum + Number(item?.evaluation?.[field] || 0), 0) / history.length);
};

async function resolveActiveResumeContext(student, enabled = true) {
    if (!enabled) return { resumeId: null, resumeContext: null };
    let resume = null;
    if (student.activeResumeId) {
        resume = await Resume.findOne({
            _id: student.activeResumeId,
            studentId: student._id,
            status: "analyzed"
        }).select("_id analysis").lean();
    }
    if (!resume) {
        resume = await Resume.findOne({
            studentId: student._id,
            status: "analyzed",
            isCurrent: true
        }).select("_id analysis").lean();
    }
    const resumeContext = buildResumeInterviewContext(resume?.analysis);
    return {
        resumeId: resumeContext ? resume._id : null,
        resumeContext
    };
}


export async function createInterview(req, res) {
    try {
        const {
    role,
    skills,
    difficulty = "medium",
    totalQuestions = 5,
    useResumeContext = true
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

        // Students may interview for cross-domain roles and skills, so accept
        // user-selected values instead of restricting them to their degree branch.
        // The saved branch remains the student's academic context for AI prompts and analytics.
        const requestedSkills = Array.isArray(skills)
            ? [...new Set(skills.map(skill => String(skill || "").trim()).filter(Boolean))]
            : [];
        const selectedSkills = requestedSkills.map(skill => skill.slice(0, 80));
        const selectedRole = String(role || "").trim().slice(0, 100);

        // Validate interview details
        if (!selectedRole || selectedSkills.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Enter a target role and select at least one skill."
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

        const resumeSnapshot = await resolveActiveResumeContext(student, useResumeContext !== false);

        // Start the interview using the selected active analysed resume when available.
        const interviewSession = await startInterview({
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            difficulty,
            totalQuestions,
            resumeContext: resumeSnapshot.resumeContext
        });

        // Save interview in MongoDB
        const newInterview = await Interview.create({
            studentId,
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            resumeId: resumeSnapshot.resumeId,
            resumeBased: Boolean(resumeSnapshot.resumeContext),
            resumeContext: resumeSnapshot.resumeContext,
            currentQuestion: interviewSession.currentQuestion,
            currentDifficulty: interviewSession.currentDifficulty,
            totalQuestions,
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
            resumeBased: Boolean(resumeSnapshot.resumeContext),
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
        const savedInterview = await Interview.findById(interviewId).select("+resumeContext");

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
            totalQuestions: savedInterview.totalQuestions,
            resumeContext: savedInterview.resumeContext,
            resumeBased: savedInterview.resumeBased
        };

        // Evaluate in request memory, then persist score summaries only.
        const result = await submitAnswer(interviewSession, answer);
        const scoreHistory = interviewSession.history.map(scoreSummary);

        savedInterview.history = scoreHistory;
        savedInterview.currentQuestion = result.completed ? null : interviewSession.currentQuestion;
        savedInterview.currentDifficulty = interviewSession.currentDifficulty;
        savedInterview.completed = result.completed;
        savedInterview.averageScore = averageMetric(scoreHistory, "score");
        savedInterview.technicalSkillsScore = averageMetric(scoreHistory, "technicalSkillsScore");
        savedInterview.communicationScore = averageMetric(scoreHistory, "communicationScore");

        await savedInterview.save();
        if (savedInterview.completed) {
            scheduleStudentKnowledgeReindex(savedInterview.studentId, "interview_completed");
        }

        return res.status(200).json({
            success: true,
            message: "Answer evaluated successfully. The answer text was not stored.",
            evaluation: result.evaluation,
            nextQuestion: result.nextQuestion,
            nextDifficulty: result.nextDifficulty,
            completed: result.completed,
            transcriptStored: false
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
                "role department skills averageScore completed totalQuestions history createdAt interviewMode"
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
