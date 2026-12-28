import { useCallback, useEffect, useState } from "react";
import { FileText, UploadCloud, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { apiRequest, apiRequestBlob } from "../services/api";
import { useLocation, useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import ResumeAnalysisList from "../components/ResumeAnalysisList";
import ResumeJobMatcher from "../components/ResumeJobMatcher";
import ResumeSkillGapRoadmap from "../components/ResumeSkillGapRoadmap";
import ResumeImprovementStudio from "../components/ResumeImprovementStudio";
import "./ResumeAnalyzerPage.css";
import { ResumeSectionSkeleton } from "../components/SkeletonLoader";

export default function ResumeAnalyzerPage({ requiredMode = false, onCompleted }) {
    const navigate = useNavigate();
    const location = useLocation();
    const showRequiredOnboarding = requiredMode || location.state?.resumeRequired === true;
    const [resumeData, setResumeData] = useState({ requirement: null, resumes: [], archivedResumes: [], activeResume: null });
    const [selectedFile, setSelectedFile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [activatingId, setActivatingId] = useState("");
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [archiveToDelete, setArchiveToDelete] = useState(null);
    const [deletingArchiveId, setDeletingArchiveId] = useState("");
    const [fileActionId, setFileActionId] = useState("");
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
                archivedResumes: data.archivedResumes || [],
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
                ? "Your sign-in session was rejected during resume upload. Please sign in again and retry. Your current resume is unchanged."
                : err.message || "Resume upload or analysis failed.");
            await loadResumes({ silent: true });
        } finally {
            setUploading(false);
        }
    };

    const handleActivate = async resumeId => {
        const previousActive = resumeData.activeResume;
        const nextActive = [...resumeData.resumes, ...resumeData.archivedResumes].find(item => item._id === resumeId) || previousActive;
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


    const handleDeleteActiveResume = async () => {
        setDeleting(true);
        setError("");
        setMessage("");
        try {
            const result = await apiRequest("/students/me/resumes/active", {
                method: "DELETE",
                redirectOn401: false
            });
            setShowDeleteConfirm(false);
            setMessage(result.message || "Active resume deleted.");
            await loadResumes({ silent: true });
        } catch (err) {
            setError(err.message || "Unable to delete the active resume.");
        } finally {
            setDeleting(false);
        }
    };


    const handleDeleteArchivedResume = async () => {
        if (!archiveToDelete?._id) return;
        const target = archiveToDelete;
        setDeletingArchiveId(target._id);
        setError("");
        setMessage("");
        try {
            const result = await apiRequest(`/students/me/resumes/${target._id}`, {
                method: "DELETE",
                redirectOn401: false
            });
            setArchiveToDelete(null);
            setMessage(result.message || "Archived resume version deleted.");
            await loadResumes({ silent: true });
        } catch (err) {
            setError(err.message || "Unable to delete this archived resume version.");
        } finally {
            setDeletingArchiveId("");
        }
    };


    const handleResumeFile = async (resume, action) => {
        if (!resume?._id || !["preview", "download"].includes(action)) return;

        let previewWindow = null;
        if (action === "preview") {
            previewWindow = window.open("about:blank", "_blank");
            if (!previewWindow) {
                setError("Allow pop-ups for Placement-360 to preview your resume.");
                return;
            }
            previewWindow.opener = null;
            previewWindow.document.title = "Opening resume preview…";
        }

        setFileActionId(`${resume._id}:${action}`);
        setError("");
        setMessage("");
        try {
            const query = action === "download" ? "?download=1" : "";
            const blob = await apiRequestBlob(
                `/students/me/resumes/${resume._id}/file${query}`,
                { redirectOn401: false }
            );
            const objectUrl = URL.createObjectURL(blob);

            if (action === "preview") {
                previewWindow.location.replace(objectUrl);
                window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30 * 60 * 1000);
                setMessage("Resume preview opened in a new tab.");
            } else {
                const link = document.createElement("a");
                link.href = objectUrl;
                link.download = resume.originalName || "resume";
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000);
                setMessage("Resume downloaded successfully.");
            }
        } catch (err) {
            previewWindow?.close();
            setError(err.message || `Unable to ${action} this resume.`);
        } finally {
            setFileActionId("");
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
                        : "Get your ATS score, placement readiness and job-specific resume matches."}</p>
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
                    <div><h2>Active resume</h2><p>Your currently selected resume, ATS score, suggestions and extracted skills.</p></div>
                </div>
                {uploading && <ResumeSectionSkeleton />}
                {loading ? <ResumeSectionSkeleton /> :
                    <ResumeAnalysisList
                        resumes={resumeData.resumes}
                        activeResumeId={resumeData.activeResume?._id}
                        onActivate={handleActivate}
                        activatingId={activatingId}
                        onDelete={() => setShowDeleteConfirm(true)}
                        deleting={deleting}
                        onPreview={resume => handleResumeFile(resume, "preview")}
                        onDownload={resume => handleResumeFile(resume, "download")}
                        fileActionId={fileActionId}
                    />}
            </section>

            {resumeData.activeResume?._id && <ResumeJobMatcher resumeId={resumeData.activeResume._id} />}
            {resumeData.activeResume?._id && <ResumeSkillGapRoadmap resumeId={resumeData.activeResume._id} />}
            {resumeData.activeResume?._id && <ResumeImprovementStudio resumeId={resumeData.activeResume._id} />}

            <section className="resume-history-section">
                <div className="resume-history-heading">
                    <div><h2>Resume history</h2><p>Restore an earlier upload for placement preparation, or permanently delete a version you no longer need.</p></div>
                </div>
                {loading ? <ResumeSectionSkeleton /> :
                    <ResumeAnalysisList
                        resumes={resumeData.archivedResumes}
                        activeResumeId={resumeData.activeResume?._id}
                        onActivate={handleActivate}
                        activatingId={activatingId}
                        onDeleteArchived={resume => setArchiveToDelete(resume)}
                        deletingArchivedId={deletingArchiveId}
                        onPreview={resume => handleResumeFile(resume, "preview")}
                        onDownload={resume => handleResumeFile(resume, "download")}
                        fileActionId={fileActionId}
                        emptyMessage="No previous resume versions yet."
                    />}
            </section>
        </main>

        {showDeleteConfirm && <div className="resume-delete-modal-backdrop">
            <section
                className="resume-delete-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="resume-delete-title"
            >
                <div className="resume-delete-modal-icon"><Trash2 size={21} /></div>
                <h2 id="resume-delete-title">Delete your active resume?</h2>
                <p>
                    This removes the active resume from your profile and deletes its stored file.
                    Previously uploaded versions remain archived.
                </p>
                <p className="resume-delete-modal-note">
                    Your manually added skills and profile links will be kept. You can upload another resume at any time.
                </p>
                <div className="resume-delete-modal-actions">
                    <button
                        type="button"
                        className="resume-delete-cancel"
                        onClick={() => setShowDeleteConfirm(false)}
                        disabled={deleting}
                    >
                        Keep resume
                    </button>
                    <button
                        type="button"
                        className="resume-delete-confirm"
                        onClick={handleDeleteActiveResume}
                        disabled={deleting}
                    >
                        {deleting ? "Deleting…" : "Delete resume"}
                    </button>
                </div>
            </section>
        </div>}

        {archiveToDelete && <div className="resume-delete-modal-backdrop">
            <section
                className="resume-delete-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="resume-archive-delete-title"
            >
                <div className="resume-delete-modal-icon"><Trash2 size={21} /></div>
                <h2 id="resume-archive-delete-title">Delete this archived version?</h2>
                <p>
                    <strong>{archiveToDelete.originalName || "This resume"}</strong> will be removed from your history and its stored file will be permanently deleted.
                </p>
                <p className="resume-delete-modal-note">
                    Your active resume, extracted skills and profile links will remain unchanged. A minimal deletion record is retained for account integrity.
                </p>
                <div className="resume-delete-modal-actions">
                    <button
                        type="button"
                        className="resume-delete-cancel"
                        onClick={() => setArchiveToDelete(null)}
                        disabled={Boolean(deletingArchiveId)}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="resume-delete-confirm"
                        onClick={handleDeleteArchivedResume}
                        disabled={Boolean(deletingArchiveId)}
                    >
                        {deletingArchiveId ? "Deleting…" : "Delete version"}
                    </button>
                </div>
            </section>
        </div>}
    </div>;
}
