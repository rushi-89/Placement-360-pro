import { useEffect, useRef, useState } from "react";

const VISION_MODULE_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";
const WASM_ROOT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

let visionLoader;
function loadVision() {
    if (!visionLoader) {
        // Load the package as an ES module. The previous UMD-global lookup could
        // fail on CDN responses where the bundle did not expose window.vision.
        visionLoader = import(/* @vite-ignore */ VISION_MODULE_URL).then(module => {
            if (!module.FaceLandmarker || !module.FilesetResolver) {
                throw new Error("MediaPipe loaded, but its face-landmark APIs were not found.");
            }
            return module;
        }).catch(error => {
            visionLoader = null;
            throw new Error(`Face-analysis library failed to load: ${error.message || error}`);
        });
    }
    return visionLoader;
}

export default function InterviewIntegrityMonitor({ enabled, onReport }) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const detectorRef = useRef(null);
    const frameRef = useRef(0);
    const lastEventRef = useRef({});
    const awaySinceRef = useRef(0);
    const noFaceSinceRef = useRef(0);
    const cameraEndedRef = useRef(false);
    const [faceCount, setFaceCount] = useState(0);
    const [signal, setSignal] = useState("Waiting for first camera frame…");
    const neutralSinceRef = useRef(0);
    const reportRef = useRef({ enabled: true, status: "starting", faceAbsentEvents: 0, multipleFaceEvents: 0, prolongedTurnEvents: 0, cameraInterruptions: 0, events: [] });
    const [status, setStatus] = useState("Requesting camera permission…");
    const [error, setError] = useState("");

    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        let raf = 0;
        const emit = (type, detail) => {
            const now = Date.now();
            if (now - (lastEventRef.current[type] || 0) < 8000) return;
            lastEventRef.current[type] = now;
            const report = reportRef.current;
            if (type === "face_absent") report.faceAbsentEvents += 1;
            if (type === "multiple_faces") report.multipleFaceEvents += 1;
            if (type === "prolonged_head_turn") report.prolongedTurnEvents += 1;
            report.events.push({ type, at: new Date(now).toISOString(), detail });
            report.events = report.events.slice(-50);
            onReport?.({ ...report, events: [...report.events] });
        };
        const start = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
                if (!active) { stream.getTracks().forEach(track => track.stop()); return; }
                streamRef.current = stream;
                stream.getVideoTracks().forEach(track => {
                    track.addEventListener("ended", () => {
                        if (!active || cameraEndedRef.current) return;
                        cameraEndedRef.current = true;
                        reportRef.current.cameraInterruptions += 1;
                        reportRef.current.status = "interrupted";
                        emit("camera_interruption", "Camera video track ended during the interview.");
                        setStatus("Camera interrupted");
                        onReport?.({ ...reportRef.current, events: [...reportRef.current.events] });
                    }, { once: true });
                });
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
                const vision = await loadVision();
                const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);
                const detector = await vision.FaceLandmarker.createFromOptions(fileset, {
                    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
                    runningMode: "VIDEO",
                    numFaces: 3,
                    minFaceDetectionConfidence: 0.65,
                    minFacePresenceConfidence: 0.65,
                    minTrackingConfidence: 0.65,
                    outputFaceBlendshapes: false,
                    outputFacialTransformationMatrixes: true
                });
                if (!active) { detector.close(); return; }
                detectorRef.current = detector;
                reportRef.current.status = "monitoring";
                reportRef.current.error = "";
                setStatus("Camera monitoring active");
                const analyse = () => {
                    if (!active || !videoRef.current || videoRef.current.readyState < 2) { raf = requestAnimationFrame(analyse); return; }
                    const now = performance.now();
                    if (now - frameRef.current > 650) {
                        frameRef.current = now;
                        const result = detector.detectForVideo(videoRef.current, now);
                        const faces = result.faceLandmarks || [];
                        const wallNow = Date.now();
                        setFaceCount(faces.length);
                        if (!faces.length) {
                            if (!noFaceSinceRef.current) noFaceSinceRef.current = wallNow;
                            // Require a continuous absence interval to avoid flagging brief detector dropouts.
                            if (wallNow - noFaceSinceRef.current >= 1500) {
                                setSignal("No face detected");
                                emit("face_absent", "No face detected continuously for at least 1.5 seconds.");
                            } else setSignal("Checking face presence…");
                            awaySinceRef.current = 0;
                        } else {
                            noFaceSinceRef.current = 0;
                            if (faces.length === 1) setSignal("Face detected — monitoring head position");
                            else setSignal("Multiple faces detected");
                        }
                        if (faces.length > 1) {
                            emit("multiple_faces", "More than one face detected in the camera frame.");
                        }
                        if (faces.length === 1) {
                            const points = faces[0];
                            const nose = points[1];
                            const leftEyeOuter = points[33];
                            const rightEyeOuter = points[263];
                            const leftDistance = Math.hypot(nose.x - leftEyeOuter.x, nose.y - leftEyeOuter.y);
                            const rightDistance = Math.hypot(nose.x - rightEyeOuter.x, nose.y - rightEyeOuter.y);
                            const distanceSum = Math.max(leftDistance + rightDistance, 0.001);
                            // Relative asymmetry is a more useful yaw proxy than distance from the eye midpoint.
                            const yawAsymmetry = Math.abs(leftDistance - rightDistance) / distanceSum;
                            if (yawAsymmetry > 0.18) {
                                neutralSinceRef.current = 0;
                                if (!awaySinceRef.current) awaySinceRef.current = wallNow;
                                if (wallNow - awaySinceRef.current >= 2200) {
                                    setSignal("Prolonged head turn detected");
                                    emit("prolonged_head_turn", "Face landmark asymmetry indicates a sustained horizontal head turn (over 2.2 seconds).");
                                } else setSignal("Head turn detected — checking duration");
                            } else {
                                if (!neutralSinceRef.current) neutralSinceRef.current = wallNow;
                                if (wallNow - neutralSinceRef.current >= 700) awaySinceRef.current = 0;
                            }
                        }
                    }
                    raf = requestAnimationFrame(analyse);
                };
                raf = requestAnimationFrame(analyse);
            } catch (cameraError) {
                if (!active) return;
                reportRef.current.status = cameraError.name === "NotAllowedError" || cameraError.name === "PermissionDeniedError" ? "permission_denied" : "initialization_failed";
                // Startup failures are not camera interruptions. Only an ended camera track
                // after monitoring has started should increment cameraInterruptions.
                setStatus("Monitoring unavailable");
                const reason = cameraError.name === "NotAllowedError" || cameraError.name === "PermissionDeniedError"
                    ? "Camera permission was denied. Allow camera access in your browser and retry, or continue without monitoring."
                    : cameraError.name === "NotFoundError"
                        ? "No camera was found on this device."
                        : cameraError.message || "Camera monitoring could not start. Your voice interview can continue."; 
                setError(reason);
                reportRef.current.error = String(reason).slice(0, 240);
                onReport?.({ ...reportRef.current, events: [...reportRef.current.events] });
            }
        };
        start();
        return () => {
            active = false;
            cancelAnimationFrame(raf);
            detectorRef.current?.close?.();
            detectorRef.current = null;
            streamRef.current?.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        };
    }, [enabled, onReport]);

    if (!enabled) return null;
    return <section className="vi-integrity">
        <div className="vi-integrity-copy"><strong>Optional integrity monitoring</strong><span>{status}</span><small>Live check: {signal} · Faces detected: {faceCount}</small>{error && <small>{error}</small>}<small>Video is analysed locally. No camera footage is recorded or uploaded. Signals are not proof of misconduct.</small></div>
        <video ref={videoRef} className="vi-integrity-preview" muted playsInline aria-label="Your webcam preview" />
    </section>;
}
