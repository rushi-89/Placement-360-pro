import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./VoiceInterviewSession.css";
import { BadgeSkeleton, InterviewResultsSkeleton } from "../components/SkeletonLoader";
import VoiceBot from "../components/interview/VoiceBot";
import InterviewIntegrityMonitor from "../components/interview/InterviewIntegrityMonitor";
import { Mic, MicOff, PhoneOff, CheckCircle2, Volume2 } from "lucide-react";

const LIVEKIT_SDK_URL = "https://cdn.jsdelivr.net/npm/livekit-client/dist/livekit-client.umd.min.js";
const AGENT_WAIT_MS = 25000;
const MOODS = {
    connecting: { label: "Connecting", hint: "Preparing your secure voice session." },
    waiting: { label: "Interviewer is joining", hint: "This usually takes a few seconds." },
    listening: { label: "Listening", hint: "Speak naturally. Take your time." },
    speaking: { label: "Speaking", hint: "Listen to the question." },
    muted: { label: "Microphone muted", hint: "Unmute when you are ready to answer." },
    offline: { label: "Disconnected", hint: "Reconnect or start a new interview." }
};
const formatTime = seconds => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function loadLiveKitSdk() {
    if (window.LivekitClient?.Room) return Promise.resolve(window.LivekitClient);
    return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-livekit-client="umd"]');
        const script = existing || document.createElement("script");
        const onLoad = () => window.LivekitClient?.Room
            ? resolve(window.LivekitClient)
            : reject(new Error("LiveKit client library loaded but its API was unavailable."));
        const onError = () => reject(new Error("Could not load the LiveKit calling library. Refresh and try again."));
        script.addEventListener("load", onLoad, { once: true });
        script.addEventListener("error", onError, { once: true });
        if (!existing) {
            script.src = LIVEKIT_SDK_URL;
            script.async = true;
            script.dataset.livekitClient = "umd";
            document.head.appendChild(script);
        }
    });
}

function VoiceInterviewSession() {
    const location = useLocation();
    const navigate = useNavigate();
    const session = location.state || {};
    const { interviewId, roomName, serverUrl, token, role, department, totalQuestions, skills = [], difficulty, enableIntegrityMonitoring = false, projectDefenceEnabled = false, projectTitle = "" } = session;
    const roomRef = useRef(null);
    const audioElementsRef = useRef(new Set());
    const transcriptRef = useRef([]);
    const logRef = useRef(null);
    const [status, setStatus] = useState("Preparing your LiveKit voice interview…");
    const [joined, setJoined] = useState(false);
    const [agentPresent, setAgentPresent] = useState(false);
    const [agentSpeaking, setAgentSpeaking] = useState(false);
    const [transcript, setTranscript] = useState([]);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [micEnabled, setMicEnabled] = useState(true);
    const [seconds, setSeconds] = useState(0);
    const [agentLate, setAgentLate] = useState(false);
    const [audioBlocked, setAudioBlocked] = useState(false);
    const [integrityReport, setIntegrityReport] = useState(null);
    const updateIntegrityReport = useCallback(report => setIntegrityReport(report), []);

    const addTranscript = useCallback((speaker, text) => {
        const clean = String(text || "").trim();
        if (!clean) return;
        const current = transcriptRef.current;
        const previous = current[current.length - 1];
        if (previous?.speaker === speaker && previous.text === clean) return;
        const entry = { speaker, text: clean, timestamp: Date.now() };
        transcriptRef.current = [...current, entry];
        setTranscript(transcriptRef.current);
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
    }, [transcript]);

    useEffect(() => {
        if (!interviewId || !roomName || !serverUrl || !token || roomRef.current) return undefined;
        let active = true;
        let room;
        const connect = async () => {
            try {
                const sdk = await loadLiveKitSdk();
                if (!active) return;
                room = new sdk.Room({ adaptiveStream: true, dynacast: true });
                roomRef.current = room;

                room.on(sdk.RoomEvent.TrackSubscribed, (track, publication, participant) => {
                    if (track.kind === sdk.Track.Kind.Audio) {
                        const element = track.attach();
                        element.autoplay = true;
                        element.playsInline = true;
                        document.body.appendChild(element);
                        audioElementsRef.current.add(element);
                        element.play().catch(() => setAudioBlocked(true));
                        if (participant.identity !== room.localParticipant.identity) setAgentPresent(true);
                    }
                });
                room.on(sdk.RoomEvent.TrackUnsubscribed, track => {
                    track.detach().forEach(element => {
                        audioElementsRef.current.delete(element);
                        element.remove();
                    });
                });
                room.on(sdk.RoomEvent.ParticipantConnected, participant => {
                    if (participant.identity !== room.localParticipant.identity) {
                        setAgentPresent(true);
                        setStatus("Your AI interviewer has joined.");
                    }
                });
                room.on(sdk.RoomEvent.ParticipantDisconnected, participant => {
                    if (participant.identity !== room.localParticipant.identity) setAgentPresent(false);
                });
                room.on(sdk.RoomEvent.ActiveSpeakersChanged, speakers => {
                    setAgentSpeaking(speakers.some(person =>
                        person.identity !== room.localParticipant.identity && person.isSpeaking
                    ));
                });
                room.on(sdk.RoomEvent.TranscriptionReceived, (segments, participant) => {
                    const speaker = participant?.identity === room.localParticipant.identity ? "student" : "interviewer";
                    for (const segment of segments || []) addTranscript(speaker, segment.text);
                });
                room.on(sdk.RoomEvent.Disconnected, () => {
                    if (active) {
                        setJoined(false);
                        setStatus("Call disconnected.");
                    }
                });

                setStatus("Connecting to LiveKit…");
                await room.connect(serverUrl, token);
                if (!active) {
                    await room.disconnect();
                    return;
                }
                await room.localParticipant.setMicrophoneEnabled(true);
                setJoined(true);
                setStatus("Connected. Your AI interviewer will begin shortly.");
            } catch (connectError) {
                console.error("[LiveKit] Connection failed:", connectError);
                if (active) setError(connectError.message || "Unable to connect to the AI interviewer.");
            }
        };
        const timer = setTimeout(connect, 0);
        return () => {
            active = false;
            clearTimeout(timer);
            room?.disconnect().catch(() => {});
            roomRef.current = null;
        };
    }, [interviewId, roomName, serverUrl, token, addTranscript]);

    const pollForResults = async () => {
        for (let attempt = 0; attempt < 24; attempt += 1) {
            await new Promise(resolve => setTimeout(resolve, 2500));
            const response = await apiRequest(`/interviews/${interviewId}`);
            if (response?.interview?.completed) return true;
        }
        return false;
    };

    const finishInterview = async () => {
        if (!joined || saving) return;
        setSaving(true);
        setError("");
        try {
            await apiRequest(`/interviews/voice/${interviewId}/finish`, { method: "POST", body: JSON.stringify({ transcript: transcriptRef.current, integrityReport }) });
            await roomRef.current?.disconnect();
            setJoined(false);
            setStatus("Interview ended. Waiting for your results…");
            const completed = await pollForResults();
            if (completed) {
                navigate(`/interview-results/${interviewId}`);
            } else {
                setError("Your call ended, but LiveKit has not sent the completion results yet. Please check Interview History again shortly.");
                setSaving(false);
            }
        } catch (finishError) {
            setError(finishError.message || "Could not finish the interview. Please try again.");
            setSaving(false);
        }
    };

    const toggleMic = async () => {
        try {
            await roomRef.current?.localParticipant.setMicrophoneEnabled(!micEnabled);
            setMicEnabled(value => !value);
        } catch (micError) {
            setError(micError.message || "Could not change microphone state.");
        }
    };

    const leaveWithoutSaving = async () => {
        try {
            await apiRequest(`/interviews/voice/${interviewId}/finish`, { method: "POST" });
            await roomRef.current?.disconnect();
        } catch (leaveError) {
            console.error("[LiveKit] Could not close interview room:", leaveError);
            await roomRef.current?.disconnect();
        }
        navigate("/dashboard");
    };

    useEffect(() => () => {
        roomRef.current?.disconnect().catch(() => {});
        audioElementsRef.current.forEach(element => {
            element.pause();
            element.srcObject = null;
            element.remove();
        });
        audioElementsRef.current.clear();
    }, []);

    const enableAudio = () => {
        audioElementsRef.current.forEach(element => element.play().catch(() => {}));
        setAudioBlocked(false);
    };

    if (!interviewId || !roomName || !serverUrl || !token) {
        return <><StudentSidebar /><main className="voice-interview-page"><section className="vi-missing"><h2>Voice session not found</h2><button onClick={() => navigate("/ai-interview")}>Start a new interview</button></section></main></>;
    }

    const mood = !joined ? (error ? "offline" : "connecting")
        : !agentPresent ? "waiting"
        : agentSpeaking ? "speaking"
        : micEnabled ? "listening" : "muted";

    return (
        <><StudentSidebar /><main className="voice-interview-page">
            <header className="vi-header">
                <div><span>PLACEMENT 360 · LIVEKIT AI INTERVIEW</span><h1>{projectDefenceEnabled ? "Project Defence: " : ""}{role}</h1><p>{department}{difficulty ? ` · ${difficulty} level` : ""} · up to {totalQuestions} questions{projectDefenceEnabled && projectTitle ? ` · ${projectTitle}` : ""}</p></div>
                <time className={joined ? "vi-timer live" : "vi-timer"} aria-label="Interview duration"><i />{formatTime(seconds)}</time>
            </header>
            {saving && <InterviewResultsSkeleton />}
            <div className="vi-layout" hidden={saving}>
                <section className="vi-stage">
                    <VoiceBot mood={mood} />
                    <div className="vi-state" role="status">
                        {mood === "connecting" && !error ? <BadgeSkeleton /> : <strong key={mood}>{MOODS[mood].label}</strong>}
                        <p>{MOODS[mood].hint}</p>
                    </div>
                    {audioBlocked && <button type="button" className="vi-notice" onClick={enableAudio}><Volume2 size={16} /> Tap to hear the interviewer</button>}
                    {agentLate && joined && !agentPresent && <p className="vi-notice" role="alert">The interviewer has not joined. Check that the deployed LiveKit agent name matches LIVEKIT_AGENT_NAME on Render.</p>}
                    {error && <p className="vi-notice error" role="alert">{error}</p>}
                    {enableIntegrityMonitoring && <InterviewIntegrityMonitor enabled={enableIntegrityMonitoring} onReport={updateIntegrityReport} />}
                    <div className="vi-controls">
                        <button type="button" className={micEnabled ? "vi-round" : "vi-round off"} onClick={toggleMic} disabled={!joined || saving} aria-pressed={!micEnabled} aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}>{micEnabled ? <Mic size={22} /> : <MicOff size={22} />}</button>
                        <button type="button" className="vi-finish" onClick={finishInterview} disabled={!joined || saving}><CheckCircle2 size={18} /> Finish &amp; view results</button>
                        <button type="button" className="vi-round leave" onClick={leaveWithoutSaving} disabled={saving} aria-label="Leave interview" title="Leave interview"><PhoneOff size={22} /></button>
                    </div>
                </section>
                <aside className="vi-panel">
                    <h2>Live transcript</h2>
                    <div className="vi-log" ref={logRef} aria-live="polite">
                        {transcript.length ? transcript.map((item, index) => <div key={index} className={`vi-bubble ${item.speaker}`}><b>{item.speaker === "student" ? "You" : "Interviewer"}</b><p>{item.text}</p></div>)
                            : <div className="vi-empty"><Mic size={22} /><p>Your conversation appears here if the agent publishes transcription.</p></div>}
                    </div>
                    {skills.length > 0 && <div className="vi-skills">{skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
                    <p className="vi-privacy">Audio is streamed through LiveKit. Placement-360 stores the completion summary and evaluated score summaries, not the raw conversation transcript.</p>
                    <p className="vi-privacy">If the transcript panel stays empty, the agent may not be publishing transcription; the call can still work.</p>
                </aside>
            </div>
        </main></>
    );
}
export default VoiceInterviewSession;
