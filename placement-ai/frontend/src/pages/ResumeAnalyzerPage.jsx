import { useCallback, useEffect, useState } from "react";
import { FileText, UploadCloud, ShieldCheck, Sparkles } from "lucide-react";
import { apiRequest } from "../services/api";
import { useLocation, useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import ResumeAnalysisList from "../components/ResumeAnalysisList";
import "./ResumeAnalyzerPage.css";
import { ResumeSectionSkeleton, BadgeSkeleton } from "../components/SkeletonLoader";

export default function ResumeAnalyzerPage({ requiredMode = false, onCompleted }) {
    const navigate = useNavigate();
    const location = useLocation();
    const showRequiredOnboarding = requiredMode || location.state?.resumeRequired === true;
    const [resumeData, setResumeData] = useState({ requirement: null, resumes: [], activeResume: null });
    const [selectedFile, setSelectedFile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [activatingId, setActivatingId] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const handleOnboardingCompleted = useCallback(() => {
        onCompleted?.();
        if (location.state?.resumeRequired) {
            navigate("/dashboard", { replace: true, state: { resumeOnboardingComplete: true } });
        }
    }, [location.state?.resumeRequired, navigate, onCompleted]);

    const loadResumes = useCallback(async ({ silent = false } = {}) => {
        if (!silent) {
            setLoading(true);
            setError("");
        }
        try {
            const data = await apiRequest("/students/me/resumes", { redirectOn401: false });
            setResumeData({
                requirement: data.requirement || null,
                resumes: data.resumes || [],
                activeResume: data.activeResume || null
            });
            const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
            localStorage.setItem("user", JSON.stringify({
                ...storedUser,
                skills: data.studentSkills || storedUser.skills || [],
                resumeSkills: data.resumeSkills || [],
                activeResumeId: data.activeResume?._id || null
            }));
            if (data.requirement?.completed) handleOnboardingCompleted();
        } catch (err) {
            setError(err.message || "Unable to load resume history.");
        } finally {
            setLoading(false);
        }
    }, [handleOnboardingCompleted]);

    useEffect(() => { loadResumes(); }, [loadResumes]);

    const handleUpload = async event => {
        event.preventDefault();
        setMessage("");
        setError("");
        if (!selectedFile) {
            setError("Choose your resume before starting the analysis.");
            return;
        }
        if (selectedFile.size > 5 * 1024 * 1024) {
            setError("Resume must be 5 MB or smaller.");
            return;
        }

        const payload = new FormData();
        payload.append("resume", selectedFile);
        setUploading(true);
        try {
            const result = await apiRequest("/students/me/resumes", { method: "POST", body: payload, redirectOn401: false });
            setMessage(result.message || "Resume analysed successfully.");
            setSelectedFile(null);
            await loadResumes({ silent: true });
        } catch (err) {
            setError(err.status === 401
                ? "Your sign-in session was rejected during resume upload. Please sign in again and retry. Your existing resume versions are unchanged."
                : err.message || "Resume upload or analysis failed.");
            await loadResumes({ silent: true });
        } finally {
            setUploading(false);
        }
    };

    const handleActivate = async resumeId => {
        const previousActive = resumeData.activeResume;
        const nextActive = resumeData.resumes.find(item => item._id === resumeId) || previousActive;
        setActivatingId(resumeId);
        setError("");
        setMessage("");
        setResumeData(current => ({ ...current, activeResume: nextActive }));
        try {
            const result = await apiRequest(`/students/me/resumes/${resumeId}/activate`, { method: "PATCH", redirectOn401: false });
            const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
            localStorage.setItem("user", JSON.stringify({
                ...storedUser,
                skills: result.studentSkills || storedUser.skills || [],
                activeResumeId: resumeId
            }));
            setMessage(result.message || "Active resume updated.");
            await loadResumes({ silent: true });
        } catch (err) {
            setResumeData(current => ({ ...current, activeResume: previousActive }));
            setError(err.message || "Unable to switch active resume.");
        } finally {
            setActivatingId("");
        }
    };

    return <div className={showRequiredOnboarding ? "resume-page resume-page-required" : "resume-page"}>
        {!showRequiredOnboarding && <StudentSidebar />}
        <main className="resume-page-main">
            <header className="resume-page-header">
                <div>
                    <span className="resume-page-eyebrow">PLACEMENT READINESS · AI RESUME ENGINE</span>
                    <h1>{showRequiredOnboarding ? "Start with your resume" : "Resume Analyzer"}</h1>
                    <p>{showRequiredOnboarding
                        ? "Upload a current resume to unlock your Third Year or Final Year student workspace."
                        : "Analyse each resume separately and use the version that best matches your current career goal."}</p>
                    {resumeData.requirement?.required && <span className="resume-required-label">Required for {resumeData.requirement.yearLabel}</span>}
                </div>
                <div className="resume-page-header-icon"><FileText size={30} /></div>
            </header>

            {showRequiredOnboarding && <section className="resume-required-note">
                <ShieldCheck size={19} />
                <p>Resume analysis is a required placement-readiness step for Third Year and Final Year students. Your resume stays in your account, and its extracted profile is shared with faculty assigned to your department.</p>
            </section>}

            <section className="resume-upload-card">
                <div className="resume-upload-heading">
                    <span><UploadCloud size={19} /></span>
                    <div><h2>Upload a resume</h2><p>Supported formats: PDF, DOCX and TXT · Maximum file size: 5 MB</p></div>
                </div>
                <form onSubmit={handleUpload} className="resume-upload-form">
                    <label className="resume-file-picker">
                        <input
                            type="file"
                            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                            onChange={event => { setSelectedFile(event.target.files?.[0] || null); setError(""); setMessage(""); }}
                            disabled={uploading}
                        />
                        <FileText size={20} />
                        <span>{selectedFile ? selectedFile.name : "Choose your resume file"}</span>
                        <small>{selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : "Select a file from your device"}</small>
                    </label>
                    <button type="submit" disabled={uploading || !selectedFile}>
                        <Sparkles size={16} /> Analyse resume
                    </button>
                </form>
                <p className="resume-ai-disclosure">The resume is processed by Gemini AI to extract the information shown below. AI extraction can make mistakes; review the details before relying on them.</p>
                {error && <p className="resume-feedback resume-feedback-error" role="alert">
                    {error}
                    {/session|token/i.test(error) && <button type="button" className="resume-sign-in-again" onClick={() => {
                        localStorage.removeItem("token");
                        localStorage.removeItem("user");
                        navigate("/login", { replace: true });
                    }}>Sign in again</button>}
                </p>}
                {message && <p className="resume-feedback resume-feedback-success" role="status">{message}</p>}
            </section>

            <section className="resume-history-section">
                <div className="resume-history-heading">
                    <div><h2>Your resume versions</h2><p>Previous uploads are retained separately. Switching versions changes which extracted skills are active for preparation.</p></div>
                    <span>{loading ? <BadgeSkeleton /> : `${resumeData.resumes.length} ${resumeData.resumes.length === 1 ? "version" : "versions"}`}</span>
                </div>
                {uploading && <ResumeSectionSkeleton />}
                {loading ? <ResumeSectionSkeleton /> :
                    <ResumeAnalysisList
                        resumes={resumeData.resumes}
                        activeResumeId={resumeData.activeResume?._id}
                        onActivate={handleActivate}
                        activatingId={activatingId}
                    />}
            </section>
        </main>
    </div>;
}
