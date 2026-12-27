import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./VoiceInterviewSession.css";
import { BadgeSkeleton, InterviewResultsSkeleton } from "../components/SkeletonLoader";
import VoiceBot from "../components/interview/VoiceBot";
import { Mic, MicOff, PhoneOff, CheckCircle2, Volume2 } from "lucide-react";

const AGENT_WAIT_MS = 25000;

const MOODS = {
    connecting: { label: "", hint: "" },
    waiting: { label: "Interviewer is joining", hint: "This usually takes a few seconds." },
    listening: { label: "Listening", hint: "Speak naturally. Take your time." },
    thinking: { label: "Thinking", hint: "Your interviewer is preparing a reply." },
    speaking: { label: "Speaking", hint: "Listen to the question." },
    muted: { label: "Microphone muted", hint: "Unmute when you are ready to answer." },
    offline: { label: "Disconnected", hint: "Leave and start a new interview." }
};

const formatTime = seconds => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function VoiceInterviewSession() {
    const location = useLocation();
    const navigate = useNavigate();
    const session = location.state || {};
    const { interviewId, roomId, token, role, department, totalQuestions, participantId, skills = [], difficulty } = session;
    const meetingRef = useRef(null);
    const transcriptRef = useRef([]);
    const audioNodesRef = useRef(new Map());
    const [status, setStatus] = useState("Preparing your voice interview…");
    const [joined, setJoined] = useState(false);
    const [transcript, setTranscript] = useState([]);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [micEnabled, setMicEnabled] = useState(true);
    const [sdkReady, setSdkReady] = useState(Boolean(window.VideoSDK));

    const [agentPresent, setAgentPresent] = useState(false);
    const [agentState, setAgentState] = useState("");
    const [agentTalking, setAgentTalking] = useState(false);
    const [agentLate, setAgentLate] = useState(false);
    const [audioBlocked, setAudioBlocked] = useState(false);
    const [caption, setCaption] = useState(null);
    const [seconds, setSeconds] = useState(0);
    const stageRef = useRef(null);
    const logRef = useRef(null);
    const audioContextRef = useRef(null);
    const metersRef = useRef({});
    const agentFeedRef = useRef(new Set());
    const seenAgentsRef = useRef(new WeakSet());
    const pendingRef = useRef(null);

    const addTranscript = useCallback((entry) => {
        const current = transcriptRef.current;
        const previous = current[current.length - 1];
        // VideoSDK may emit several text chunks for one speaker turn. Combine
        // adjacent chunks so one spoken answer is evaluated as one response.
        if (previous && previous.speaker === entry.speaker) {
            // Both transcription feeds can deliver the same first line.
            if (previous.text.endsWith(entry.text)) return;
            transcriptRef.current = [
                ...current.slice(0, -1),
                { ...previous, text: `${previous.text} ${entry.text}`.trim(), timestamp: entry.timestamp }
            ];
        } else {
            transcriptRef.current = [...current, entry];
        }
        setTranscript(transcriptRef.current);
    }, []);

    // Keep an unfinished sentence on screen, and save it if no final version arrives.
    const flushPending = useCallback(() => {
        if (pendingRef.current) addTranscript(pendingRef.current);
        pendingRef.current = null;
        setCaption(null);
    }, [addTranscript]);

    const handleSegment = useCallback((entry, type) => {
        if (pendingRef.current && pendingRef.current.speaker !== entry.speaker) flushPending();
        if (type && type !== "final") {
            pendingRef.current = entry;
            setCaption(entry);
            return;
        }
        pendingRef.current = null;
        setCaption(null);
        addTranscript(entry);
    }, [addTranscript, flushPending]);

    const meterStream = useCallback((key, track) => {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioContextRef.current ||= new AudioContextClass();
        audioContextRef.current.resume().catch(() => {});
        const analyser = audioContextRef.current.createAnalyser();
        analyser.fftSize = 256;
        audioContextRef.current.createMediaStreamSource(new MediaStream([track])).connect(analyser);
        metersRef.current[key] = { analyser, data: new Uint8Array(analyser.fftSize) };
    }, []);

    // Drive the avatar from real audio without re-rendering on every frame.
    useEffect(() => {
        let frame;
        let lastVoice = 0;
        const level = meter => {
            if (!meter) return 0;
            meter.analyser.getByteTimeDomainData(meter.data);
            const sum = meter.data.reduce((total, value) => total + ((value - 128) / 128) ** 2, 0);
            return Math.min(1, Math.sqrt(sum / meter.data.length) * 5);
        };
        const tick = now => {
            const agent = level(metersRef.current.agent);
            const student = level(metersRef.current.student);
            if (agent > 0.08) lastVoice = now;
            setAgentTalking(Boolean(lastVoice) && now - lastVoice < 500);
            stageRef.current?.style.setProperty("--level", Math.max(agent, student).toFixed(3));
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, []);

    useEffect(() => {
        if (!joined) return undefined;
        const timer = setInterval(() => setSeconds(value => value + 1), 1000);
        return () => clearInterval(timer);
    }, [joined]);

    useEffect(() => {
        if (!joined || agentPresent) return undefined;
        const timer = setTimeout(() => setAgentLate(true), AGENT_WAIT_MS);
        return () => clearTimeout(timer);
    }, [joined, agentPresent]);

    useEffect(() => {
        if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    }, [transcript, caption]);

    useEffect(() => {
        if (!window.VideoSDK) {
            const existing = document.querySelector('script[data-videosdk="rtc"]');
            const script = existing || document.createElement("script");
            script.src = "https://sdk.videosdk.live/js-sdk/1.3.3/videosdk.js";
            script.async = true;
            script.dataset.videosdk = "rtc";
            script.onload = () => setSdkReady(true);
            script.onerror = () => setError("Could not load the VideoSDK calling library. Refresh the page and try again.");
            if (!existing) document.head.appendChild(script);
        }
    }, []);

    const attachAudio = useCallback((participant) => {
        if (!participant || audioNodesRef.current.has(participant.id)) return;
        const addStream = (stream) => {
            if (stream.kind !== "audio" || !stream.track) return;
            let audio = audioNodesRef.current.get(participant.id);
            if (!audio) {
                audio = document.createElement("audio");
                audio.autoplay = true;
                audio.playsInline = true;
                audioNodesRef.current.set(participant.id, audio);
            }
            audio.srcObject = new MediaStream([stream.track]);
            audio.play().catch(() => setAudioBlocked(true));
            meterStream("agent", stream.track);
        };
        participant.on("stream-enabled", addStream);
        participant.on("stream-disabled", (stream) => {
            if (stream.kind === "audio") {
                const audio = audioNodesRef.current.get(participant.id);
                if (audio) audio.srcObject = null;
            }
        });
    }, [meterStream]);

    useEffect(() => {
        if (!sdkReady || !roomId || !token || !window.VideoSDK || meetingRef.current) return;
        let active = true;
        const connect = async () => {
            try {
                window.VideoSDK.config(token);
                const meeting = window.VideoSDK.initMeeting({
                    meetingId: roomId,
                    name: "Placement-360 Student",
                    participantId,
                    micEnabled: true,
                    webcamEnabled: false
                });
                meetingRef.current = meeting;
                meeting.on("meeting-joined", async () => {
                    if (!active) return;
                    setJoined(true);
                    setStatus("Connected. Your AI interviewer will begin shortly.");
                    try {
                        await meeting.startTranscription({});
                        setStatus("Live interview in progress");
                    } catch (transcriptionError) {
                        console.error("VideoSDK transcription could not start:", transcriptionError);
                        setStatus("Connected. Live transcription is unavailable; this session may not be scored.");
                    }
                });
                meeting.on("meeting-left", () => {
                    if (active) setJoined(false);
                });
                const onParticipant = participant => {
                    attachAudio(participant);
                    setAgentPresent(true);
                    if (!participant.isAgent || seenAgentsRef.current.has(participant)) return;
                    seenAgentsRef.current.add(participant);
                    setAgentState(participant.agentState || "");
                    participant.on("agent-state-changed", state => setAgentState(state));
                    participant.on("agent-transcription-received", ({ segment, participant: speaker }) => {
                        if (!segment?.text) return;
                        // Once the agent feed covers a speaker, ignore the meeting
                        // transcription for them so lines are not recorded twice.
                        const who = speaker?.id === meeting.localParticipant?.id ? "student" : "interviewer";
                        agentFeedRef.current.add(who);
                        handleSegment({
                            speaker: who,
                            text: segment.text,
                            timestamp: segment.timestamp || Date.now()
                        }, segment.type);
                    });
                };
                meeting.on("participant-joined", onParticipant);
                meeting.on("participant-left", participant => {
                    if (active && participant.id !== meeting.localParticipant?.id) {
                        setAgentPresent(false);
                        setAgentState("");
                    }
                });
                meeting.localParticipant?.on?.("stream-enabled", stream => {
                    if (stream.kind === "audio" && stream.track) meterStream("student", stream.track);
                });
                meeting.on("transcription-text", (data) => {
                    const who = data.participantId === meeting.localParticipant?.id ? "student" : "interviewer";
                    if (!data.text || agentFeedRef.current.has(who)) return;
                    handleSegment({
                        speaker: who,
                        text: data.text,
                        timestamp: data.timestamp || Date.now()
                    });
                });
                meeting.on("transcription-state-changed", (data) => {
                    if (data.status === "TRANSCRIPTION_STARTED") setStatus("Live interview in progress");
                });
                [...(meeting.participants?.values?.() || [])].forEach(onParticipant);
                await meeting.join();
            } catch (connectError) {
                console.error("VideoSDK join error:", connectError);
                if (active) setError(connectError.message || "Unable to connect to the AI interviewer.");
            }
        };
        // Defer by one tick so React StrictMode's mount/unmount rehearsal cancels
        // the first attempt before it claims meetingRef. Otherwise, with the SDK
        // already loaded, the real mount never connects in development.
        const connectTimer = setTimeout(connect, 0);
        return () => { active = false; clearTimeout(connectTimer); };
    }, [sdkReady, roomId, token, participantId, attachAudio, handleSegment, meterStream]);

    const finishInterview = async () => {
        flushPending();
        if (!transcriptRef.current.some(item => item.speaker === "student")) {
            setError("No spoken responses were captured yet. Continue the interview before ending it.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            try { await meetingRef.current?.stopTranscription(); } catch { /* best effort */ }
            await apiRequest("/interviews/voice/complete", {
                method: "POST",
                body: JSON.stringify({ interviewId, transcript: transcriptRef.current })
            });
            transcriptRef.current = [];
            setTranscript([]);
            try { await meetingRef.current?.leave(); } catch { /* best effort */ }
            navigate(`/interview-results/${interviewId}`);
        } catch (saveError) {
            setError(saveError.message || "Could not save your interview. Please try again.");
        } finally { setSaving(false); }
    };

    const toggleMic = async () => {
        try {
            if (micEnabled) await meetingRef.current?.muteMic();
            else await meetingRef.current?.unmuteMic();
            setMicEnabled(!micEnabled);
        } catch (micError) { setError(micError.message || "Could not change microphone state."); }
    };

    const leaveWithoutSaving = async () => {
        try { await meetingRef.current?.leave(); } catch { /* best effort */ }
        navigate("/dashboard");
    };

    useEffect(() => () => {
        try { meetingRef.current?.leave(); } catch { /* cleanup */ }
        audioNodesRef.current.forEach(audio => { audio.pause(); audio.srcObject = null; });
        audioNodesRef.current.clear();
        audioContextRef.current?.close().catch(() => {});
        audioContextRef.current = null;
    }, []);

    const enableAudio = () => {
        audioContextRef.current?.resume().catch(() => {});
        audioNodesRef.current.forEach(audio => audio.play().catch(() => setAudioBlocked(true)));
        setAudioBlocked(false);
    };

    if (!interviewId || !roomId || !token) {
        return <><StudentSidebar /><main className="voice-interview-page"><section className="vi-missing"><h2>Voice session not found</h2><button onClick={() => navigate("/ai-interview")}>Start a new interview</button></section></main></>;
    }

    const mood = !joined
        ? (seconds > 0 || error ? "offline" : "connecting")
        : !agentPresent ? "waiting"
        : agentTalking || agentState === "speaking" ? "speaking"
        : agentState === "thinking" ? "thinking"
        : micEnabled ? "listening" : "muted";
    const lines = caption ? [...transcript, { ...caption, live: true }] : transcript;
    const lastQuestion = [...lines].reverse().find(item => item.speaker === "interviewer");

    return (
        <><StudentSidebar /><main className="voice-interview-page">
            <header className="vi-header">
                <div><span>PLACEMENT 360 · LIVE AI INTERVIEW</span><h1>{role}</h1><p>{department}{difficulty ? ` · ${difficulty} level` : ""} · up to {totalQuestions} questions</p></div>
                <time className={joined ? "vi-timer live" : "vi-timer"} aria-label="Interview duration"><i />{formatTime(seconds)}</time>
            </header>
            {saving && <InterviewResultsSkeleton />}
            <div className="vi-layout" hidden={saving}>
                <section className="vi-stage" ref={stageRef}>
                    <VoiceBot mood={mood} />
                    <div className="vi-state" role="status">
                        {mood === "connecting" && !error ? <BadgeSkeleton /> : <strong key={mood}>{MOODS[mood].label || "Unable to connect"}</strong>}
                        <p>{MOODS[mood].hint}</p>
                    </div>
                    <p className="vi-question">{lastQuestion?.text || ""}</p>
                    {audioBlocked && <button type="button" className="vi-notice" onClick={enableAudio}><Volume2 size={16} /> Tap to hear the interviewer</button>}
                    {agentLate && joined && !agentPresent && <p className="vi-notice" role="alert">The interviewer has not joined. Leave and try again, or check that your VideoSDK agent is deployed.</p>}
                    {joined && status.startsWith("Connected. Live transcription") && <p className="vi-notice">{status}</p>}
                    {error && <p className="vi-notice error" role="alert">{error}</p>}
                    <div className="vi-controls">
                        <button type="button" className={micEnabled ? "vi-round" : "vi-round off"} onClick={toggleMic} disabled={!joined} aria-pressed={!micEnabled} aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}>{micEnabled ? <Mic size={22} /> : <MicOff size={22} />}</button>
                        <button type="button" className="vi-finish" onClick={finishInterview} disabled={!joined || saving}><CheckCircle2 size={18} /> Finish &amp; view results</button>
                        <button type="button" className="vi-round leave" onClick={leaveWithoutSaving} aria-label="Leave without saving" title="Leave without saving"><PhoneOff size={22} /></button>
                    </div>
                </section>
                <aside className="vi-panel">
                    <h2>Live transcript</h2>
                    <div className="vi-log" ref={logRef} aria-live="polite">
                        {lines.length ? lines.map((item, index) => <div key={index} className={`vi-bubble ${item.speaker}${item.live ? " live" : ""}`}><b>{item.speaker === "student" ? "You" : "Interviewer"}</b><p>{item.text}</p></div>)
                            : <div className="vi-empty"><Mic size={22} /><p>Your conversation appears here as you talk.</p></div>}
                    </div>
                    {skills.length > 0 && <div className="vi-skills">{skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
<<<<<<< Updated upstream
                    <p className="vi-privacy">Audio streams live to VideoSDK. The live transcript is used in memory to score your answers, then discarded. Only scores and concise feedback are saved. Video is off.</p>
=======
                    <p className="vi-privacy">Audio streams live to VideoSDK. We do not save the conversation, only your scores and feedback. Video is off.</p>
>>>>>>> Stashed changes
                </aside>
            </div>
        </main></>
    );
}
export default VoiceInterviewSession;
