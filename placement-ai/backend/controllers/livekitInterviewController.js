import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Interview from "../models/Interview.js";
import { evaluateAnswer } from "../answerEvaluator.js";
import { buildResumeInterviewContext } from "../utils/resumeInterviewContext.js";
import { getDepartmentInterviewProfile } from "../departmentInterviewProfiles.js";
import Resume from "../models/Resume.js";

const getConfig = () => {
    const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_AGENT_NAME } = process.env;
    if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !LIVEKIT_AGENT_NAME) {
        throw new Error("LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET and LIVEKIT_AGENT_NAME.");
    }
    return {
        url: LIVEKIT_URL,
        host: LIVEKIT_URL.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:").replace(/\/$/, ""),
        apiKey: LIVEKIT_API_KEY,
        apiSecret: LIVEKIT_API_SECRET,
        agentName: LIVEKIT_AGENT_NAME
    };
};

const makeRoomAdminToken = (config, roomName) => jwt.sign(
    { video: { roomAdmin: true, room: roomName } },
    config.apiSecret,
    { algorithm: "HS256", issuer: config.apiKey, subject: config.apiKey, expiresIn: "5m" }
);

// LiveKit DeleteRoom requires roomCreate, not roomAdmin.
// Keep this grant separate from the room-scoped admin token used for agent dispatch.
const makeRoomCreateToken = (config) => jwt.sign(
    { video: { roomCreate: true } },
    config.apiSecret,
    { algorithm: "HS256", issuer: config.apiKey, subject: config.apiKey, expiresIn: "5m" }
);

const makeParticipantToken = (config, roomName, identity, name) => jwt.sign(
    {
        video: {
            roomJoin: true,
            room: roomName,
            canPublish: true,
            canSubscribe: true,
            canPublishData: true
        },
        name
    },
    config.apiSecret,
    { algorithm: "HS256", issuer: config.apiKey, subject: identity, expiresIn: "2h" }
);

async function livekitPost(config, path, body) {
    const response = await fetch(`${config.host}/twirp/livekit.${path}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${path === "RoomService/DeleteRoom" ? makeRoomCreateToken(config) : makeRoomAdminToken(config, body.room)}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.msg || payload.message || payload.error || `LiveKit request failed (${response.status}).`);
    }
    return payload;
}

async function resolveResumeContext(student, enabled) {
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
    return { resumeId: resumeContext ? resume._id : null, resumeContext };
}

export async function startLiveKitVoiceInterview(req, res) {
    let interview;
    try {
        const config = getConfig();
        const { role, skills, difficulty = "medium", totalQuestions = 5, useResumeContext = true, enableIntegrityMonitoring = false } = req.body;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(studentId || "")) {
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
            ? [...new Set(skills.map(value => String(value || "").trim()).filter(Boolean))].map(value => value.slice(0, 80))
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

        const resumeSnapshot = await resolveResumeContext(student, useResumeContext !== false);
        const interviewId = new mongoose.Types.ObjectId();
        const roomName = `placement360-${interviewId.toString()}`;
        interview = await Interview.create({
            _id: interviewId,
            studentId,
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            currentDifficulty: difficulty,
            totalQuestions,
            resumeId: resumeSnapshot.resumeId,
            resumeBased: Boolean(resumeSnapshot.resumeContext),
            resumeContext: resumeSnapshot.resumeContext,
            history: [],
            completed: false,
            interviewMode: "voice",
            integrityMonitoringEnabled: Boolean(enableIntegrityMonitoring),
            livekitRoomName: roomName
        });

        const metadata = {
            role: selectedRole,
            skills: selectedSkills.join(", "),
            difficulty,
            totalQuestions,
            branch: departmentProfile.department,
            student_name: student.name || "Student",
            interviewId: interview._id.toString(),
            resumeBased: Boolean(resumeSnapshot.resumeContext),
            resumeContext: resumeSnapshot.resumeContext || {}
        };

        await livekitPost(config, "AgentDispatchService/CreateDispatch", {
            agent_name: config.agentName,
            room: roomName,
            metadata: JSON.stringify(metadata)
        });

        const participantIdentity = `student-${studentId}`;
        const token = makeParticipantToken(config, roomName, participantIdentity, student.name || "Placement-360 Student");

        return res.status(201).json({
            success: true,
            interviewId: interview._id,
            roomName,
            serverUrl: config.url,
            token,
            participantIdentity,
            role: selectedRole,
            department: departmentProfile.department,
            skills: selectedSkills,
            difficulty,
            totalQuestions,
            resumeBased: Boolean(resumeSnapshot.resumeContext)
        });
    } catch (error) {
        if (interview) await Interview.findByIdAndDelete(interview._id).catch(() => {});
        console.error("[LiveKit] Start voice interview failed:", error);
        return res.status(502).json({ success: false, message: error.message || "Could not start the LiveKit interview." });
    }
}

export async function finishLiveKitVoiceInterview(req, res) {
    try {
        const config = getConfig();
        const { interviewId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(interviewId || "")) {
            return res.status(400).json({ success: false, message: "Invalid interview ID." });
        }
        const interview = await Interview.findById(interviewId);
        if (!interview) return res.status(404).json({ success: false, message: "Interview not found." });
        if (interview.studentId.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: "You are not authorized to finish this interview." });
        }
        if (interview.interviewMode !== "voice" || !interview.livekitRoomName) {
            return res.status(400).json({ success: false, message: "This is not an active LiveKit voice interview." });
        }
        if (!interview.completed) {
            if (interview.integrityMonitoringEnabled && req.body?.integrityReport) {
                const supplied = req.body.integrityReport;
                interview.integrityReport = {
                    status: String(supplied.status || "reported").slice(0, 40),
                    error: String(supplied.error || "").slice(0, 240),
                    faceAbsentEvents: Math.max(0, Math.min(500, Number(supplied.faceAbsentEvents) || 0)),
                    multipleFaceEvents: Math.max(0, Math.min(500, Number(supplied.multipleFaceEvents) || 0)),
                    prolongedTurnEvents: Math.max(0, Math.min(500, Number(supplied.prolongedTurnEvents) || 0)),
                    cameraInterruptions: Math.max(0, Math.min(100, Number(supplied.cameraInterruptions) || 0)),
                    events: Array.isArray(supplied.events) ? supplied.events.slice(0, 50).map(event => ({
                        type: String(event?.type || "unknown").slice(0, 50),
                        at: String(event?.at || "").slice(0, 40),
                        detail: String(event?.detail || "").slice(0, 180)
                    })) : [],
                    reviewed: false,
                    savedAt: new Date()
                };
            }
            const transcript = Array.isArray(req.body?.transcript) ? req.body.transcript.slice(0, 200) : [];
            const pairs = [];
            let pendingQuestion = "";

            for (const entry of transcript) {
                const text = String(entry?.text || "").trim();
                if (!text) continue;
                if (entry.speaker === "interviewer") {
                    pendingQuestion = pendingQuestion ? `${pendingQuestion} ${text}` : text;
                } else if (entry.speaker === "student" && pendingQuestion) {
                    pairs.push({ question: pendingQuestion.slice(0, 2000), answer: text.slice(0, 4000) });
                    pendingQuestion = "";
                }
            }

            const scoreHistory = [];
            for (const pair of pairs.slice(0, interview.totalQuestions)) {
                const evaluation = await evaluateAnswer({
                    question: pair.question,
                    expectedConcepts: interview.skills,
                    department: interview.department,
                    role: interview.role,
                    resumeContext: interview.resumeContext,
                    studentAnswer: pair.answer
                });
                scoreHistory.push(scoreSummary(evaluation));
            }

            await livekitPost(config, "RoomService/DeleteRoom", { room: interview.livekitRoomName });

            if (scoreHistory.length) {
                const average = field => Math.round(
                    scoreHistory.reduce((sum, item) => sum + Number(item.evaluation?.[field] || 0), 0) / scoreHistory.length
                );
                interview.history = scoreHistory;
                interview.averageScore = average("score");
                interview.technicalSkillsScore = average("technicalSkillsScore");
                interview.communicationScore = average("communicationScore");
                interview.completed = true;
                interview.currentQuestion = null;
                await interview.save();
                console.info("[LiveKit] Results evaluated from client transcription", {
                    interviewId: String(interview._id),
                    evaluatedResponses: scoreHistory.length
                });
            }
            if (interview.isModified()) await interview.save();
        }
        return res.status(202).json({
            success: true,
            message: interview.completed
                ? "Interview ended and results saved."
                : "Interview ended. Waiting for the LiveKit completion callback; structured answers or transcription are required for scores.",
            completed: interview.completed,
            evaluatedResponses: interview.history?.length || 0
        });
    } catch (error) {
        console.error("[LiveKit] Finish voice interview failed:", error);
        return res.status(502).json({ success: false, message: error.message || "Could not end the LiveKit interview." });
    }
}

const safeEqual = (a, b) => {
    const left = Buffer.from(String(a || ""));
    const right = Buffer.from(String(b || ""));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const scoreSummary = (evaluation) => ({
    topic: String(evaluation?.assessedSkill || "General").slice(0, 100),
    evaluation: {
        score: Number(evaluation?.score) || 0,
        technicalSkillsScore: Number(evaluation?.technicalSkillsScore) || 0,
        communicationScore: Number(evaluation?.communicationScore ?? evaluation?.communication ?? evaluation?.clarity) || 0,
        correctness: Number(evaluation?.correctness) || 0,
        understanding: Number(evaluation?.understanding) || 0,
        completeness: Number(evaluation?.completeness) || 0,
        clarity: Number(evaluation?.clarity) || 0,
        communication: Number(evaluation?.communicationScore ?? evaluation?.communication ?? evaluation?.clarity) || 0,
        assessedSkill: String(evaluation?.assessedSkill || "General").slice(0, 100),
        strengths: Array.isArray(evaluation?.strengths) ? evaluation.strengths.slice(0, 5) : [],
        missingConcepts: Array.isArray(evaluation?.missingConcepts) ? evaluation.missingConcepts.slice(0, 5) : [],
        feedback: String(evaluation?.feedback || "").slice(0, 500),
        nextTopic: String(evaluation?.nextTopic || "").slice(0, 100)
    }
});

export async function receiveLiveKitAgentCompletion(req, res) {
    try {
        const expected = process.env.LIVEKIT_AGENT_WEBHOOK_SECRET;
        const received = req.get("x-placement-webhook-secret");
        if (!expected || !safeEqual(received, expected)) {
            console.warn("[LiveKit] Completion webhook rejected: invalid webhook authentication.");
            return res.status(401).json({ success: false, message: "Invalid webhook authentication." });
        }

        const payload = req.body || {};
        const roomValue = payload.room;
        const roomName = typeof roomValue === "string"
            ? roomValue
            : roomValue?.name || payload.room_name || payload.roomName;
        const metadata = payload.metadata && typeof payload.metadata === "object"
            ? payload.metadata
            : payload.job?.metadata && typeof payload.job.metadata === "object"
                ? payload.job.metadata
                : {};
        const interviewId = payload.interviewId || payload.interview_id || metadata.interviewId;
        const roomId = payload.room_id || payload.roomId || roomValue?.sid || "";
        const jobId = payload.job_id || payload.jobId || payload.job?.id || "";
        const resultData = payload.results || payload.data || payload.collected_data || payload.structured_data || {};
        const rawAnswers = resultData.answers || payload.answers;
        const answers = Array.isArray(rawAnswers) ? rawAnswers : [];
        const summaryValue = payload.summary || resultData.summary || payload.call_summary || "";
        const summary = typeof summaryValue === "string"
            ? summaryValue
            : summaryValue && typeof summaryValue === "object"
                ? JSON.stringify(summaryValue)
                : "";

        console.info("[LiveKit] Completion webhook received", {
            room: roomName || null,
            interviewId: interviewId || null,
            hasSummary: Boolean(summary),
            answerCount: answers.length,
            payloadKeys: Object.keys(payload)
        });

        let interview = roomName
            ? await Interview.findOne({ livekitRoomName: roomName }).select("+resumeContext")
            : null;
        if (!interview && interviewId && mongoose.Types.ObjectId.isValid(String(interviewId))) {
            interview = await Interview.findById(interviewId).select("+resumeContext");
        }
        if (!interview) {
            console.error("[LiveKit] Completion webhook could not match an interview.", {
                room: roomName || null,
                interviewId: interviewId || null
            });
            return res.status(404).json({ success: false, message: "No Placement-360 interview matches this LiveKit completion payload." });
        }
        if (interview.completed) return res.status(200).json({ success: true, completed: true, duplicate: true });

        const scoreHistory = [];
        for (const item of answers.slice(0, interview.totalQuestions)) {
            const question = String(item?.question || item?.prompt || "").trim().slice(0, 2000);
            const studentAnswer = String(item?.answer || item?.studentAnswer || item?.response || "").trim().slice(0, 4000);
            if (!question || !studentAnswer) continue;
            const evaluation = await evaluateAnswer({
                question,
                expectedConcepts: interview.skills,
                department: interview.department,
                role: interview.role,
                resumeContext: interview.resumeContext,
                studentAnswer
            });
            scoreHistory.push(scoreSummary(evaluation));
        }

        const average = field => scoreHistory.length
            ? Math.round(scoreHistory.reduce((sum, item) => sum + Number(item.evaluation?.[field] || 0), 0) / scoreHistory.length)
            : 0;

        interview.history = scoreHistory;
        interview.averageScore = average("score");
        interview.technicalSkillsScore = average("technicalSkillsScore");
        interview.communicationScore = average("communicationScore");
        interview.voiceSummary = summary.slice(0, 12000);
        interview.livekitJobId = String(jobId || "").slice(0, 200);
        interview.livekitRoomId = String(roomId || "").slice(0, 200);
        interview.completed = true;
        interview.currentQuestion = null;
        await interview.save();

        console.info("[LiveKit] Interview completion saved", {
            interviewId: String(interview._id),
            evaluatedResponses: scoreHistory.length,
            summaryStored: Boolean(interview.voiceSummary)
        });

        return res.status(200).json({
            success: true,
            interviewId: interview._id,
            completed: true,
            evaluatedResponses: scoreHistory.length,
            summaryStored: Boolean(interview.voiceSummary),
            transcriptStored: false
        });
    } catch (error) {
        console.error("[LiveKit] Completion webhook failed:", error);
        return res.status(500).json({ success: false, message: "Could not process LiveKit interview completion." });
    }
}
