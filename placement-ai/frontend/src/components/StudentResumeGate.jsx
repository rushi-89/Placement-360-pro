import { useCallback, useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { apiRequest } from "../services/api";
import ResumeAnalyzerPage from "../pages/ResumeAnalyzerPage";
import "./StudentResumeGate.css";
import { StudentPageSkeleton } from "./SkeletonLoader";
import StudentSidebar from "./StudentSidebar";

export default function StudentResumeGate() {
    const navigate = useNavigate();
    const user = (() => {
        try { return JSON.parse(localStorage.getItem("user") || "null"); }
        catch { return null; }
    })();
    const [access, setAccess] = useState(user?.role === "student" ? "checking" : "allowed");
    const [error, setError] = useState("");

    const checkRequirement = useCallback(async () => {
        if (user?.role !== "student") {
            setAccess("allowed");
            return;
        }
        setAccess("checking");
        setError("");
        try {
            const result = await apiRequest("/students/me/resumes", { redirectOn401: false });
            const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
            localStorage.setItem("user", JSON.stringify({
                ...savedUser,
                skills: result.studentSkills || savedUser.skills || [],
                resumeSkills: result.resumeSkills || [],
                activeResumeId: result.activeResume?._id || null
            }));
            setAccess(result.requirement?.required && !result.requirement?.completed ? "required" : "allowed");
        } catch (requestError) {
            const message = requestError.status === 401
                ? "The backend rejected this sign-in session while checking your resume requirement. Please sign in again and retry. Your resume has not been changed."
                : requestError.message || "We could not verify your resume requirement.";
            setError(message);
            setAccess("error");
        }
    }, [user?.role]);

    useEffect(() => { checkRequirement(); }, [checkRequirement]);

    const handleCompleted = useCallback(() => {
        setAccess("allowed");
        setError("");
    }, []);

    if (access === "checking") {
        return <><StudentSidebar /><StudentPageSkeleton /></>;
    }
    if (access === "error") {
        return <main className="resume-gate-error"><section>
            <span><ShieldCheck size={22} /></span>
            <h1>We could not verify your resume status</h1>
            <p>{error}</p>
            <p>Please retry. Your student workspace stays protected until the resume requirement can be checked.</p>
            {error.toLowerCase().includes("session") || error.toLowerCase().includes("token") ? (
                <div className="resume-gate-actions">
                    <button type="button" onClick={() => {
                        localStorage.removeItem("token");
                        localStorage.removeItem("user");
                        navigate("/login", { replace: true });
                    }}>Sign in again</button>
                </div>
            ) : (
                <div className="resume-gate-actions">
                    <button type="button" onClick={checkRequirement}><RefreshCw size={16} /> Retry verification</button>
                </div>
            )}
        </section></main>;
    }
    if (access === "required") return <ResumeAnalyzerPage requiredMode onCompleted={handleCompleted} />;
    return <Outlet />;
}
