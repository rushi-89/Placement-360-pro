import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Interview from "../models/Interview.js";
import { evaluateAnswer } from "../answerEvaluator.js";
import { buildResumeInterviewContext } from "../utils/resumeInterviewContext.js";
import { getDepartmentInterviewProfile } from "../departmentInterviewProfiles.js";
import Resume from "../models/Resume.js";
import { pairInterviewTranscript } from "../utils/interviewScoring.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";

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

const PROJECT_HOSTS = [
    "github.com", "gitlab.com", "hackster.io", "hackaday.io", "grabcad.com",
    "mathworks.com", "autodesk.com", "onshape.com", "tinkercad.com",
    "easyeda.com", "arduino.cc"
];

function validatePublicProjectUrl(value) {
    let url;
    try { url = new URL(String(value || "")); } catch { throw new Error("Enter a valid public project URL."); }
    if (url.protocol !== "https:") throw new Error("Project links must use HTTPS.");
    const host = url.hostname.toLowerCase();
    const allowed = PROJECT_HOSTS.some(domain => host === domain || host.endsWith(`.${domain}`));
    if (!allowed) throw new Error("This project platform is not supported for automatic fetching yet. Add a project description instead.");
    if (url.username || url.password || url.port) throw new Error("Project URL contains unsupported credentials or port information.");
    return url;
}

function stripHtml(value) {
    return String(value || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ").trim();
}

async function fetchProjectContext(projectUrlValue, suppliedDescription, branch) {
    const description = String(suppliedDescription || "").trim().slice(0, 7000);
    if (!projectUrlValue) {
        if (!description) return null;
        return { url: "", source: "student_description", title: "Student-provided project description", brief: description };
    }

    const url = validatePublicProjectUrl(projectUrlValue);
    let fetchedText = "";
    let title = url.hostname;
    let source = "public_project_page";
    const headers = { "User-Agent": "Placement360-ProjectDefence/1.0", "Accept": "text/html,application/vnd.github.raw+json,application/json" };

    try {
        let target = url;
        if (url.hostname === "github.com") {
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length < 2) throw new Error("Use a GitHub repository URL, not a profile or organisation link.");
            const owner = parts[0], repo = parts[1].replace(/\\.git$/i, "");
            title = `${owner}/${repo}`;
            source = "github_readme";
            const timeout = { signal: AbortSignal.timeout(9000), redirect: "error" };
            const apiUrl = new URL(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`);
            let readmeResponse;
            let apiFailure = "";
            try {
                readmeResponse = await fetch(apiUrl, {
                    ...timeout,
                    headers: { "User-Agent": "Placement360-ProjectDefence/1.0", Accept: "application/vnd.github.raw" }
                });
                if (!readmeResponse.ok) {
                    apiFailure = `GitHub API HTTP ${readmeResponse.status}`;
                    readmeResponse = null;
                }
            } catch (error) {
                apiFailure = error.message;
                readmeResponse = null;
            }
            if (readmeResponse) {
                fetchedText = (await readmeResponse.text()).slice(0, 9000);
            } else {
                // Public raw-content fallback avoids GitHub API rate-limit/authentication failures.
                const branchCandidates = parts.length >= 4 && ["tree", "blob"].includes(parts[2])
                    ? [parts[3]]
                    : ["main", "master"];
                const fileCandidates = ["README.md", "readme.md", "README.MD"];
                for (const branchName of branchCandidates) {
                    for (const fileName of fileCandidates) {
                        const rawUrl = new URL(`https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branchName)}/${fileName}`);
                        try {
                            const rawResponse = await fetch(rawUrl, {
                                ...timeout,
                                headers: { "User-Agent": "Placement360-ProjectDefence/1.0", Accept: "text/plain" }
                            });
                            if (rawResponse.ok) {
                                fetchedText = (await rawResponse.text()).slice(0, 9000);
                                break;
                            }
                        } catch { /* try the next public README location */ }
                    }
                    if (fetchedText) break;
                }
                if (!fetchedText) {
                    throw new Error(`GitHub could not provide a public README (${apiFailure || "README unavailable"}). The repository may be private, the link may be invalid, or no README exists. Make the repository public or add a project description.`);
                }
            }
        } else if (url.hostname === "gitlab.com") {
            const parts = url.pathname.split("/").filter(Boolean);
            if (parts.length < 2) throw new Error("Use a GitLab project URL.");
            const projectPath = parts.join("/");
            const apiUrl = new URL(`https://gitlab.com/api/v4/projects/${encodeURIComponent(projectPath)}/repository/files/README.md/raw?ref=HEAD`);
            const response = await fetch(apiUrl, { headers, signal: AbortSignal.timeout(9000), redirect: "error" });
            if (!response.ok) throw new Error(`GitLab README could not be fetched (HTTP ${response.status}).`);
            fetchedText = (await response.text()).slice(0, 9000);
            title = parts.slice(-1)[0];
            source = "gitlab_readme";
        } else {
            const response = await fetch(target, { headers, signal: AbortSignal.timeout(9000), redirect: "error" });
            if (!response.ok) throw new Error(`Project page could not be fetched (HTTP ${response.status}).`);
            const contentType = response.headers.get("content-type") || "";
            if (!contentType.includes("text/html")) throw new Error("This project page does not provide readable public HTML.");
            const html = (await response.text()).slice(0, 600000);
            const titleMatch = html.match(/<title[^>]*>([^<]*)</i);
            const descMatch = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["'][^>]*>/i)
                || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*>/i);
            title = stripHtml(titleMatch?.[1] || title);
            fetchedText = stripHtml(descMatch?.[1] || "");
        }
    } catch (error) {
        if (!description) throw new Error(`Could not automatically read this project link: ${error.message} Add a short project description and try again.`);
    }

    const brief = [fetchedText, description].filter(Boolean).join("\n\nStudent-provided additional context:\n");
    if (!brief.trim()) throw new Error("No readable project details were found. Add a short project description before starting Project Defence.");
    return {
        url: url.toString().slice(0, 1000),
        source,
        title: String(title || "Student project").slice(0, 200),
        branch: String(branch || "").slice(0, 80),
        brief: brief.slice(0, 12000)
    };
}

export async function startLiveKitVoiceInterview(req, res) {
    let interview;
    try {
        const config = getConfig();
        const { role, skills, difficulty = "medium", totalQuestions = 5, useResumeContext = true, enableIntegrityMonitoring = false, interviewMode = "voice", interviewType = "", projectDefenceEnabled = false, projectUrl = "", projectDescription = "" } = req.body;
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
        const isProjectDefence = Boolean(projectDefenceEnabled);
        if (!isProjectDefence && (!selectedRole || !selectedSkills.length)) {
            return res.status(400).json({ success: false, message: "Enter a target role and select at least one skill." });
        }
        if (isProjectDefence && !String(projectUrl || "").trim() && !String(projectDescription || "").trim()) {
            return res.status(400).json({ success: false, message: "Provide a project link or description for Project Defence." });
        }
        if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 20) {
            return res.status(400).json({ success: false, message: "Total questions must be between 1 and 20." });
        }
        if (!["easy", "medium", "hard"].includes(difficulty)) {
            return res.status(400).json({ success: false, message: "Choose a valid interview difficulty." });
        }

        const resumeSnapshot = await resolveResumeContext(student, useResumeContext !== false);
        const projectContext = projectDefenceEnabled
            ? await fetchProjectContext(projectUrl, projectDescription, departmentProfile.department)
            : null;
        const interviewId = new mongoose.Types.ObjectId();
        const roomName = `placement360-${interviewId.toString()}`;
        interview = await Interview.create({
            _id: interviewId,
            studentId,
            role: isProjectDefence ? "AI Project Defence" : selectedRole,
            department: departmentProfile.department,
            skills: isProjectDefence ? [] : selectedSkills,
            currentDifficulty: difficulty,
            totalQuestions,
            resumeId: resumeSnapshot.resumeId,
            resumeBased: Boolean(resumeSnapshot.resumeContext),
            resumeContext: resumeSnapshot.resumeContext,
            history: [],
            completed: false,
            interviewMode: "voice",
            integrityMonitoringEnabled: Boolean(enableIntegrityMonitoring),
            projectDefenceEnabled: Boolean(projectContext),
            projectUrl: projectContext?.url || "",
            projectTitle: projectContext?.title || "",
            projectContext: projectContext?.brief || "",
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
            resumeContext: resumeSnapshot.resumeContext || {},
            interviewType: isProjectDefence ? "project_defence" : "normal_interview",
            projectDefenceEnabled: Boolean(projectContext),
            projectContext: projectContext || {}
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
            resumeBased: Boolean(resumeSnapshot.resumeContext),
            interviewType: isProjectDefence ? "project_defence" : "normal_interview",
            projectDefenceEnabled: Boolean(projectContext),
            projectTitle: projectContext?.title || ""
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
            // Pair only real interviewer questions with the following student answer.
            // Acknowledgements and conversational transitions must never become scored questions.
            const pairs = pairInterviewTranscript(transcript);

            const scoreHistory = [];
            for (const pair of pairs.slice(0, interview.totalQuestions)) {
                const evaluation = await evaluateAnswer({
                    question: pair.question,
                    expectedConcepts: interview.projectDefenceEnabled
                        ? [interview.projectTitle, interview.projectContext].filter(Boolean)
                        : interview.skills,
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
                scheduleStudentKnowledgeReindex(interview.studentId, "voice_interview_completed");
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
                expectedConcepts: interview.projectDefenceEnabled ? [interview.projectTitle, interview.projectContext].filter(Boolean) : interview.skills,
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
        scheduleStudentKnowledgeReindex(interview.studentId, "voice_interview_completed");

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
