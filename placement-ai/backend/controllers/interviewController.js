
import mongoose from "mongoose";

import { startInterview, submitAnswer } from "../adaptiveInterview.js";
import { analyzeSkillGaps } from "../skillGapAnalyzer.js";
import { generateLearningRoadmap } from "../learningRoadmapGenerator.js";
import { assessVoiceInterview } from "../voiceAssessment.js";
import jwt from "jsonwebtoken";

import Student from "../models/Student.js";
import Interview from "../models/Interview.js";
import { getDepartmentInterviewProfile } from "../departmentInterviewProfiles.js";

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

        // Students may interview for cross-domain roles and skills, so accept
        // user-selected values instead of restricting them to their degree branch.
        // The saved branch remains the student's academic context for AI prompts and analytics.
        const requestedSkills = Array.isArray(skills)
            ? [...new Set(skills.map(skill => String(skill || "").trim()).filter(Boolean))]
            : [];
        const selectedSkills = requestedSkills.slice(0, 15).map(skill => skill.slice(0, 80));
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



const getVideoSdkConfig = () => {
    const { VIDEOSDK_API_KEY, VIDEOSDK_SECRET, VIDEOSDK_AGENT_ID } = process.env;
    if (!VIDEOSDK_API_KEY || !VIDEOSDK_SECRET || !VIDEOSDK_AGENT_ID) {
        throw new Error("Video interview is not configured. Please contact the placement administrator.");
    }
    return { apiKey: VIDEOSDK_API_KEY, secret: VIDEOSDK_SECRET, agentId: VIDEOSDK_AGENT_ID };
};

const createVideoSdkToken = (roomId, participantId, secret, apiKey) => jwt.sign({
    apikey: apiKey,
    permissions: ["allow_join"],
    roomId,
    participantId
}, secret, { algorithm: "HS256", expiresIn: "2h" });

async function videoSdkRequest(path, token, body) {
    const response = await fetch(`https://api.videosdk.live/v2/${path}`, {
        method: "POST",
        headers: { Authorization: token, "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || data.error || `VideoSDK request failed (${response.status}).`);
    }
    return data;
}

export async function startVoiceInterview(req, res) {
    let savedInterview;
    try {
        const { role, skills, difficulty = "medium", totalQuestions = 5 } = req.body;
        const studentId = req.user.id;
        if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "A valid student ID is required." });
        }
        const student = await Student.findById(studentId);
        if (!student) return res.status(404).json({ success: false, message: "Student not found." });
        const departmentProfile = getDepartmentInterviewProfile(student.branch);
        if (!departmentProfile) {
            return res.status(400).json({ success: false, message: "Your profile branch is missing or not supported. Update your branch in My Profile." });
        }
        const selectedRole = String(role || "").trim().slice(0, 100);
        const selectedSkills = Array.isArray(skills)
            ? [...new Set(skills.map(value => String(value || "").trim()).filter(Boolean))].slice(0, 15).map(value => value.slice(0, 80))
            : [];
        if (!selectedRole || !selectedSkills.length) {
            return res.status(400).json({ success: false, message: "Enter a target role and select at least one skill." });
        }
        if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 20) {
            return res.status(400).json({ success: false, message: "Total questions must be between 1 and 20." });
        }
        if (!["easy", "medium", "hard"].includes(difficulty)) {
            return res.status(400).json({ success: false, message: "Choose a valid interview difficulty." });
        }
        const config = getVideoSdkConfig();
        const managementToken = jwt.sign({ apikey: config.apiKey, permissions: ["allow_join"] }, config.secret, { algorithm: "HS256", expiresIn: "10m" });
        const room = await videoSdkRequest("rooms", managementToken, {});
        const roomId = room.roomId;
        if (!roomId) throw new Error("VideoSDK did not return a room ID.");
        savedInterview = await Interview.create({
            studentId, role: selectedRole, department: departmentProfile.department,
            skills: selectedSkills, currentDifficulty: difficulty, totalQuestions,
            questions: [], history: [], completed: false, interviewMode: "voice",
            videoSdkRoomId: roomId
        });
        const participantId = String(studentId);
        const token = createVideoSdkToken(roomId, participantId, config.secret, config.apiKey);
        const dispatch = await videoSdkRequest("agent/dispatch", managementToken, {
            meetingId: roomId,
            agentId: config.agentId,
            metadata: { variables: [
                { name: "role", value: selectedRole },
                { name: "branch", value: departmentProfile.department },
                { name: "skills", value: selectedSkills.join(", ") },
                { name: "difficulty", value: difficulty },
                { name: "totalQuestions", value: String(totalQuestions) }
            ] }
        });
        return res.status(201).json({
            success: true, interviewId: savedInterview._id, roomId, token,
            apiKey: config.apiKey, participantId, agentId: config.agentId,
            role: selectedRole, department: departmentProfile.department,
            skills: selectedSkills, difficulty, totalQuestions,
            dispatchStatus: dispatch?.data?.status || dispatch?.status || "requested"
        });
    } catch (error) {
        if (savedInterview) {
            await Interview.findByIdAndDelete(savedInterview._id).catch(() => {});
        }
        console.error("Start voice interview error:", error);
        return res.status(502).json({ success: false, message: error.message || "Could not start the VideoSDK interview." });
    }
}

export async function completeVoiceInterview(req, res) {
    try {
        const { interviewId, transcript } = req.body;
        if (!mongoose.Types.ObjectId.isValid(interviewId || "")) {
            return res.status(400).json({ success: false, message: "A valid interview ID is required." });
        }
        if (!Array.isArray(transcript) || transcript.length === 0 || transcript.length > 500) {
            return res.status(400).json({ success: false, message: "The interview transcript is empty or too large." });
        }

        const interview = await Interview.findById(interviewId);
        if (!interview) return res.status(404).json({ success: false, message: "Interview not found." });
        if (interview.studentId.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: "You are not authorized to access this interview." });
        }
        if (interview.interviewMode !== "voice") {
            return res.status(400).json({ success: false, message: "This is not a voice interview." });
        }
        if (interview.completed) {
            return res.status(200).json({
                success: true,
                interviewId,
                averageScore: interview.averageScore,
                technicalSkillsScore: interview.technicalSkillsScore,
                communicationScore: interview.communicationScore,
                completed: true
            });
        }

        // Transcript stays in request memory only. Persist score summaries, never
        // interviewer/student utterances or question text.
        const sessionTranscript = transcript.map(item => ({
            speaker: item?.speaker === "interviewer" ? "interviewer" : "student",
            text: String(item?.text || "").trim().slice(0, 4000)
        })).filter(item => item.text);

        if (!sessionTranscript.some(item => item.speaker === "student")) {
            return res.status(400).json({ success: false, message: "No student responses were captured. Please try the interview again." });
        }
<<<<<<< Updated upstream

        const scoreHistory = [];
        let latestQuestion = "";
        for (const item of sessionTranscript) {
            if (item.speaker === "interviewer") {
                latestQuestion = item.text;
                continue;
            }
            if (!latestQuestion || scoreHistory.length >= interview.totalQuestions) continue;

            const evaluation = await evaluateAnswer({
                question: latestQuestion,
                expectedConcepts: interview.skills,
                department: interview.department,
                role: interview.role,
                studentAnswer: item.text
            });
            scoreHistory.push(scoreSummary({
                question: { topic: evaluation.assessedSkill },
                evaluation
            }));
        }

        if (!scoreHistory.length) {
            return res.status(400).json({ success: false, message: "No role-specific interview answers were available to score." });
        }

        interview.history = scoreHistory;
        interview.averageScore = averageMetric(scoreHistory, "score");
        interview.technicalSkillsScore = averageMetric(scoreHistory, "technicalSkillsScore");
        interview.communicationScore = averageMetric(scoreHistory, "communicationScore");
=======
        const assessment = await assessVoiceInterview({
            role: interview.role,
            department: interview.department,
            skills: interview.skills,
            difficulty: interview.currentDifficulty,
            transcript: cleanTranscript
        });
        // Only scores and feedback are stored, never the conversation. The
        // per-skill entries keep skill-gap analysis and the roadmap working.
        const assessedSkills = assessment.skills.length
            ? assessment.skills
            : interview.skills.map(skill => ({ skill, score: assessment.skillsScore, feedback: assessment.summary }));
        interview.history = assessedSkills.map(item => ({
            question: { question: `${item.skill} assessment`, topic: item.skill, expectedConcepts: [item.skill] },
            evaluation: { score: item.score, feedback: item.feedback, missingConcepts: item.score < 65 ? [item.skill] : [] },
            timestamp: Date.now()
        }));
        interview.assessment = assessment;
        interview.transcript = undefined;
        interview.averageScore = assessment.overallScore;
>>>>>>> Stashed changes
        interview.completed = true;
        interview.currentQuestion = null;
        await interview.save();

        return res.status(200).json({
<<<<<<< Updated upstream
            success: true,
            interviewId,
            completed: true,
            averageScore: interview.averageScore,
            technicalSkillsScore: interview.technicalSkillsScore,
            communicationScore: interview.communicationScore,
            evaluatedResponses: scoreHistory.length,
            transcriptStored: false
        });
    } catch (error) {
        console.error("Complete voice interview error:", error);
        return res.status(500).json({ success: false, message: error.message || "Could not evaluate the voice interview." });
=======
            success: true, interviewId, completed: true,
            averageScore: interview.averageScore, evaluatedResponses: assessment.questionsAnswered
        });
    } catch (error) {
        console.error("Complete voice interview error:", error.message);
        return res.status(500).json({ success: false, message: "Could not score the interview. Please press Finish again." });
>>>>>>> Stashed changes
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
                "role department skills averageScore completed totalQuestions history createdAt interviewMode assessment"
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
