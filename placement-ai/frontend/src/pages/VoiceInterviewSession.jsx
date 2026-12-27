import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./VoiceInterviewSession.css";
import { BadgeSkeleton, InterviewResultsSkeleton, InterviewQuestionSkeleton } from "../components/SkeletonLoader";

function VoiceInterviewSession() {
    const location = useLocation();
    const navigate = useNavigate();
    const session = location.state || {};
    const { interviewId, roomId, token, role, department, totalQuestions, participantId } = session;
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

    const addTranscript = useCallback((entry) => {
        const current = transcriptRef.current;
        const previous = current[current.length - 1];
        // VideoSDK may emit several text chunks for one speaker turn. Combine
        // adjacent chunks so one spoken answer is evaluated as one response.
        if (previous && previous.speaker === entry.speaker) {
            transcriptRef.current = [
                ...current.slice(0, -1),
                { ...previous, text: `${previous.text} ${entry.text}`.trim(), timestamp: entry.timestamp }
            ];
        } else {
            transcriptRef.current = [...current, entry];
        }
        setTranscript(transcriptRef.current);
    }, []);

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
            audio.play().catch(() => setStatus("Click anywhere on the page if interviewer audio is blocked by your browser."));
        };
        participant.on("stream-enabled", addStream);
        participant.on("stream-disabled", (stream) => {
            if (stream.kind === "audio") {
                const audio = audioNodesRef.current.get(participant.id);
                if (audio) audio.srcObject = null;
            }
        });
    }, []);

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
                meeting.on("participant-joined", attachAudio);
                meeting.on("transcription-text", (data) => {
                    const isStudent = data.participantId === meeting.localParticipant?.id;
                    addTranscript({
                        speaker: isStudent ? "student" : "interviewer",
                        text: data.text,
                        timestamp: data.timestamp || Date.now()
                    });
                });
                meeting.on("transcription-state-changed", (data) => {
                    if (data.status === "TRANSCRIPTION_STARTED") setStatus("Live interview in progress");
                });
                [...(meeting.participants?.values?.() || [])].forEach(attachAudio);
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
    }, [sdkReady, roomId, token, participantId, attachAudio, addTranscript]);

    const finishInterview = async () => {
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
    }, []);

    if (!interviewId || !roomId || !token) {
        return <><StudentSidebar /><main className="voice-interview-page"><section className="voice-interview-card"><h2>Voice session not found</h2><button onClick={() => navigate("/ai-interview")}>Start a new interview</button></section></main></>;
    }

    return (
        <><StudentSidebar /><main className="voice-interview-page">
            <header className="voice-interview-header">
                <div><span>PLACEMENT 360 · LIVE AI INTERVIEW</span><h1>AI Mock Interview</h1><p>{role} · {department}</p></div>
                <button className="voice-end-button" onClick={leaveWithoutSaving}>Leave session</button>
            </header>
            {saving && <InterviewResultsSkeleton />}
            <section className="voice-interview-card" hidden={saving}>
                <div className="voice-session-meta"><span>Up to {totalQuestions} questions</span><span className="voice-status">{joined || error ? status : <BadgeSkeleton />}</span></div>
                {joined || error
                    ? <div className="voice-question"><span>LIVE VOICE SESSION</span><h2>{joined ? "Speak naturally. Your AI interviewer is listening." : "Unable to connect to your AI interviewer."}</h2></div>
                    : <InterviewQuestionSkeleton />}
                <div className="voice-controls">
                    <button className={micEnabled ? "voice-primary-button" : "voice-stop-button"} onClick={toggleMic} disabled={!joined}>{micEnabled ? "Mute microphone" : "Unmute microphone"}</button>
                    <button className="voice-submit-button" onClick={finishInterview} disabled={!joined || saving}>Finish & view results</button>
                </div>
                {error && <p className="voice-error" role="alert">{error}</p>}
                <div className="voice-transcript-panel">
                    <h3>Live transcript</h3>
                    {transcript.length ? transcript.map((item, index) => <p key={index}><strong>{item.speaker === "student" ? "You" : "AI interviewer"}:</strong> {item.text}</p>) : <p className="voice-privacy-note">Your conversation transcript will appear here as you speak.</p>}
                </div>
                <p className="voice-privacy-note">Your microphone audio is streamed live to VideoSDK so the AI interviewer can respond. The transcript is saved to your Placement-360 interview history when you finish. Video is disabled.</p>
            </section>
        </main></>
    );
}
export default VoiceInterviewSession;