import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import ResumeAnalysisList from "../components/ResumeAnalysisList";
import { normalizeDepartmentList, getDepartmentDisplayName } from "../constants/departments";
import "./FacultyDashboard.css";
import FacultySidebar from "../components/FacultySidebar";
import TrainingSessions from "../components/TrainingSessions";
import { getSkillSources } from "../utils/skillSources";

export default function FacultyDashboard() {
    const [data, setData] = useState(null);
    const [selectedStudyYear, setSelectedStudyYear] = useState("all");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState("");

    const detailModalOpen = detailLoading || Boolean(detailError) || Boolean(selectedStudent);

    useEffect(() => {
        if (!detailModalOpen) return undefined;

        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = event => {
            if (event.key === "Escape" && !detailLoading) {
                setSelectedStudent(null);
                setDetailError("");
            }
        };

        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [detailModalOpen, detailLoading]);
    const [mentorSaving, setMentorSaving] = useState(false);
    const [mentorError, setMentorError] = useState("");
    const [mentorForm, setMentorForm] = useState({ feedback: "", strengths: "", improvementAreas: "", actionItems: "", followUpDate: "" });
    const [currentAffairs, setCurrentAffairs] = useState([]);
    const [currentAffairsLoading, setCurrentAffairsLoading] = useState(true);
    const [currentAffairsError, setCurrentAffairsError] = useState("");


    const navigate = useNavigate();

    const loadDashboard = useCallback(async (refresh = false) => {
        refresh ? setRefreshing(true) : setLoading(true);
        setError("");
        try {
            setData(await apiRequest("/placement/faculty/dashboard"));
        } catch (err) {
            setError(err.message || "Unable to load department data.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => { loadDashboard(); }, [loadDashboard]);

    useEffect(() => {
        let active = true;
        apiRequest("/news?category=current")
            .then(result => { if (active) setCurrentAffairs(Array.isArray(result.articles) ? result.articles.slice(0, 3) : []); })
            .catch(err => { if (active) setCurrentAffairsError(err.message || "Current affairs are temporarily unavailable."); })
            .finally(() => { if (active) setCurrentAffairsLoading(false); });
        return () => { active = false; };
    }, []);

    const openStudentDetails = async (studentId) => {
        setSelectedStudent(null);
        setDetailError("");
        setDetailLoading(true);
        try {
            const result = await apiRequest(`/placement/faculty/students/${studentId}/performance`);
            setSelectedStudent(result);
        } catch (err) {
            setDetailError(err.message || "Unable to load student performance.");
        } finally {
            setDetailLoading(false);
        }
    };


    const saveMentorFeedback = async (event) => {
        event.preventDefault();
        if (!selectedStudent?.student?._id) return;
        setMentorSaving(true);
        setMentorError("");
        const toList = value => value.split(",").map(item => item.trim()).filter(Boolean);
        try {
            const result = await apiRequest(`/placement/faculty/students/${selectedStudent.student._id}/feedback`, {
                method: "POST",
                body: JSON.stringify({
                    feedback: mentorForm.feedback,
                    strengths: toList(mentorForm.strengths),
                    improvementAreas: toList(mentorForm.improvementAreas),
                    actionItems: toList(mentorForm.actionItems),
                    followUpDate: mentorForm.followUpDate || null
                })
            });
            setSelectedStudent(current => ({ ...current, mentorFeedback: [result.note, ...(current.mentorFeedback || [])] }));
            setMentorForm({ feedback: "", strengths: "", improvementAreas: "", actionItems: "", followUpDate: "" });
        } catch (err) {
            setMentorError(err.message || "Unable to save mentoring feedback.");
        } finally {
            setMentorSaving(false);
        }
    };

    const updateMentorStatus = async (noteId, status) => {
        if (!selectedStudent?.student?._id) return;
        try {
            const result = await apiRequest(`/placement/faculty/students/${selectedStudent.student._id}/feedback/${noteId}/status`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            setSelectedStudent(current => ({
                ...current,
                mentorFeedback: (current.mentorFeedback || []).map(note => note._id === noteId ? result.note : note)
            }));
        } catch (err) {
            setMentorError(err.message || "Unable to update mentoring status.");
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    const stats = data?.stats || {};
    const students = Array.isArray(data?.students) ? data.students : [];
    const yearCounts = {
        1: students.filter(student => student.academicYearInfo?.yearOfStudy === 1).length,
        2: students.filter(student => student.academicYearInfo?.yearOfStudy === 2).length,
        3: students.filter(student => student.academicYearInfo?.yearOfStudy === 3).length,
        4: students.filter(student => student.academicYearInfo?.yearOfStudy === 4).length
    };
    const visibleStudents = selectedStudyYear === "all"
        ? students
        : students.filter(student => student.academicYearInfo?.yearOfStudy === Number(selectedStudyYear));
    const selectedYearLabel = selectedStudyYear === "all"
        ? "all academic years"
        : ({ 1: "FY", 2: "SY", 3: "TY", 4: "Final Year" }[selectedStudyYear] || "selected year");
    const facultyName = data?.faculty?.name || "Faculty member";
    const branches = normalizeDepartmentList(
        Array.isArray(data?.faculty?.branches) && data.faculty.branches.length
            ? data.faculty.branches
            : (data?.faculty?.branch ? [data.faculty.branch] : [])
    );
    const branchLabel = branches.length
        ? branches.map(getDepartmentDisplayName).join(", ")
        : "Department not assigned";
    const firstName = facultyName.split(/\s+/).filter(Boolean)[0] || "there";
    const selectedSkillSources = getSkillSources(selectedStudent?.student);
    const initials = facultyName.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "F";
    const completion = stats.interviews ? Math.round((stats.completedInterviews / stats.interviews) * 100) : 0;
    const cards = [
        { label: "Department students", value: stats.totalStudents ?? 0, note: "Assigned to your department", icon: "▦", tone: "blue" },
        { label: "Active accounts", value: stats.activeStudents ?? 0, note: "Ready to use the portal", icon: "✓", tone: "green" },
        { label: "Interviews taken", value: stats.interviews ?? 0, note: "Mock interviews attempted", icon: "◎", tone: "violet" },
        { label: "Completed interviews", value: stats.completedInterviews ?? 0, note: completion + "% completion rate", icon: "◷", tone: "amber" },
        { label: "Average score", value: Number(stats.averageScore || 0).toFixed(1), suffix: "/100", note: "Across completed interviews", icon: "★", tone: "cyan" },
        { label: "Placed students", value: data?.analytics?.placements?.placedStudents ?? 0, note: "In your assigned departments", icon: "✓", tone: "green" },
        { label: "Final-year placement rate", value: Number(data?.analytics?.placements?.placementRate || 0).toFixed(1), suffix: "%", note: "Selected students / final-year cohort", icon: "↗", tone: "violet" },
        { label: "Average package", value: Number(data?.analytics?.placements?.averagePackageLPA || 0).toFixed(2), suffix: " LPA", note: "For recorded selected offers", icon: "₹", tone: "amber" }
    ];

    if (loading) return (
        <><FacultySidebar /><main className="faculty-shell">
            <header className="faculty-topbar"><div className="faculty-brand"><span className="faculty-brand-mark">P</span><b>Placement<span>360</span></b></div></header>
            <section className="faculty-loading">
                <div className="faculty-skeleton title-skeleton" />
                <div className="faculty-skeleton subtitle-skeleton" />
                <div className="faculty-loading-grid">{[1,2,3,4,5].map(n => <div className="faculty-skeleton loading-card" key={n} />)}</div>
                <div className="faculty-skeleton loading-panel" />
                <p>Loading your department overview…</p>
            </section>
        </main></>
    );

    if (error && !data) return (
        <><FacultySidebar /><main className="faculty-shell">
            <section className="faculty-error">
                <div className="faculty-error-mark">!</div>
                <p className="faculty-kicker">FACULTY PORTAL</p>
                <h1>We couldn't load your dashboard</h1>
                <p>{error}</p>
                <button className="faculty-primary" onClick={() => loadDashboard()}>Try again</button>
                <button className="faculty-secondary" onClick={logout}>Log out</button>
            </section>
        </main></>
    );

    return (
        <><FacultySidebar /><main className="faculty-shell">
            <header className="faculty-topbar">
                <Link to="/" className="faculty-brand" aria-label="Placement 360 home">
                    <span className="faculty-brand-mark">P</span>
                    <b>Placement<span>360</span></b>
                    <i />
                    <small>FACULTY PORTAL</small>
                </Link>
                <div className="faculty-top-actions">
                    <div className="faculty-user"><span className="faculty-avatar">{initials}</span><b>{facultyName}</b></div>
                    <button className="faculty-logout" onClick={logout}>↗ &nbsp;Log out</button>
                </div>
            </header>

            <div className="faculty-content">
                <section className="faculty-hero">
                    <div className="faculty-hero-copy">
                        <p className="faculty-kicker"><span /> YOUR DEPARTMENT WORKSPACE</p>
                        <h1>Welcome back, <em>{firstName}.</em></h1>
                        <p>Follow student participation, review mock interview progress, and help your department move forward.</p>
                        <div className="faculty-tags">
                            <span>⌂ &nbsp;{branchLabel}</span>
                            <span><i /> Department overview</span>
                        </div>
                    </div>
                    <div className="faculty-hero-side">
                        <div className="faculty-orbit orbit-a" /><div className="faculty-orbit orbit-b" />
                        <small>YOUR DEPARTMENT</small>
                        <strong>{branchLabel}</strong>
                        <p>{stats.totalStudents ?? 0} students currently assigned</p>
                        <div className="faculty-side-foot"><i /> Placement readiness workspace</div>
                    </div>
                </section>

                <TrainingSessions />

                <section className="faculty-section faculty-current-affairs">
                    <div className="faculty-section-head">
                        <div><p className="faculty-section-kicker">ENGINEERING & INDUSTRY UPDATES</p><h2>Current affairs for your department</h2>
                            <p className="faculty-description">Recent technology, research and engineering developments relevant to your assigned department.</p></div>
                        <Link className="faculty-news-link" to="/news">View all news <span aria-hidden="true">↗</span></Link>
                    </div>
                    {currentAffairsLoading ? (
                        <div className="faculty-news-grid" aria-label="Loading current affairs">{[1, 2, 3].map(item => <div className="faculty-news-skeleton" key={item} />)}</div>
                    ) : currentAffairsError ? (
                        <div className="faculty-news-message">{currentAffairsError} <Link to="/news">Open news page</Link></div>
                    ) : currentAffairs.length ? (
                        <div className="faculty-news-grid">{currentAffairs.map((article, index) => (
                            <article className="faculty-news-card" key={article.link || index}>
                                <div className="faculty-news-meta"><span>{article.source || "News"}</span><time>{article.publishedAt ? new Date(article.publishedAt).toLocaleDateString() : "Recent"}</time></div>
                                <h3>{article.title}</h3>
                                {article.description && <p>{article.description}</p>}
                                <a href={article.link} target="_blank" rel="noopener noreferrer">Read article ↗</a>
                            </article>
                        ))}</div>
                    ) : <div className="faculty-news-message">No current affairs articles are available right now. <Link to="/news">Open the full news feed</Link></div>}
                </section>

                <section className="faculty-section">
                    <div className="faculty-section-head">
                        <div><p className="faculty-section-kicker">AT A GLANCE</p><h2>Department overview</h2></div>
                        <button className="faculty-refresh" onClick={() => loadDashboard(true)} disabled={refreshing}>
                            <span className={refreshing ? "refresh-symbol spinning" : "refresh-symbol"}>↻</span>
                            {refreshing ? "Refreshing…" : "Refresh data"}
                        </button>
                    </div>
                    {error && <div className="faculty-inline-error">{error}</div>}
                    <div className="faculty-stats">
                        {cards.map(card => (
                            <article className="faculty-stat" key={card.label}>
                                <div className={"faculty-stat-icon " + card.tone}>{card.icon}</div>
                                <p>{card.label}</p>
                                <div className="faculty-stat-number"><strong>{card.value}</strong>{card.suffix && <span>{card.suffix}</span>}</div>
                                <small>{card.note}</small>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="faculty-section">
                    <div className="faculty-section-head"><div><p className="faculty-section-kicker">READINESS INSIGHTS</p><h2>Student readiness & department analytics</h2>
                    <p className="faculty-description">Based on completed mock interviews; these are practice indicators, not official placement predictions.</p></div></div>
                    <div className="faculty-stats">
                        {[
                            { label: "Practice-ready", value: data?.analytics?.readiness?.ready ?? 0, note: "Average score 75+", tone: "green" },
                            { label: "Developing", value: data?.analytics?.readiness?.developing ?? 0, note: "Average score 50–74.9", tone: "amber" },
                            { label: "Needs support", value: data?.analytics?.readiness?.needsSupport ?? 0, note: "Average score below 50", tone: "violet" },
                            { label: "Not assessed", value: data?.analytics?.readiness?.notAssessed ?? 0, note: "No completed scored interview", tone: "blue" }
                        ].map(item => <article className="faculty-stat" key={item.label}><div className={"faculty-stat-icon " + item.tone}>◈</div><p>{item.label}</p>
                            <div className="faculty-stat-number"><strong>{item.value}</strong></div><small>{item.note}</small></article>)}
                    </div>
                    <div className="faculty-table-wrap" style={{marginTop: "20px"}}><table className="faculty-table">
                        <thead><tr><th>DEPARTMENT</th><th>STUDENTS</th><th>ASSESSED</th><th>AVERAGE SCORE</th><th>PLACED</th><th>FINAL-YEAR PLACEMENT</th></tr></thead>
                        <tbody>{(data?.analytics?.branchAnalytics || []).map(item => <tr key={item.branch}><td><b>{item.branch}</b></td><td>{item.students}</td><td>{item.assessed}</td>
                            <td>{item.assessed ? <b>{Number(item.averageScore).toFixed(1)} / 100</b> : <small className="faculty-muted">No scores yet</small>}</td>
                            <td>{item.placedStudents ?? 0}</td><td>{Number(item.placementRate || 0).toFixed(1)}%</td></tr>)}</tbody>
                    </table></div>
                </section>

                <section className="faculty-section">
                    <div className="faculty-section-head">
                        <div>
                            <p className="faculty-section-kicker">PLACEMENT OUTCOMES</p>
                            <h2>Department placement analysis</h2>
                            <p className="faculty-description">Offer outcomes and package insights for students belonging to your assigned department(s) only.</p>
                        </div>
                    </div>
                    <div className="faculty-stats">
                        {[
                            { label: "Placed students", value: data?.analytics?.placements?.placedStudents ?? 0, note: "Unique students with selected offers", tone: "green" },
                            { label: "Final-year cohort", value: data?.analytics?.placements?.finalYearStudents ?? 0, note: "Students in the current final year", tone: "blue" },
                            { label: "Highest package", value: Number(data?.analytics?.placements?.highestPackageLPA || 0).toFixed(2) + " LPA", note: "Recorded selected offer", tone: "violet" },
                            { label: "Selected applications", value: data?.analytics?.placements?.selectedApplications ?? 0, note: "Offers marked selected", tone: "amber" }
                        ].map(item => <article className="faculty-stat" key={item.label}>
                            <div className={"faculty-stat-icon " + item.tone}>◈</div><p>{item.label}</p>
                            <div className="faculty-stat-number"><strong>{item.value}</strong></div><small>{item.note}</small>
                        </article>)}
                    </div>
                    <div className="faculty-table-wrap" style={{marginTop: "20px"}}>
                        <table className="faculty-table">
                            <thead><tr><th>COMPANY</th><th>SELECTED APPLICATIONS</th></tr></thead>
                            <tbody>{(data?.analytics?.placements?.companyAnalytics || []).map(item =>
                                <tr key={item.company}><td><b>{item.company}</b></td><td>{item.selectedApplications}</td></tr>
                            )}</tbody>
                        </table>
                        {!(data?.analytics?.placements?.companyAnalytics || []).length && (
                            <p className="faculty-description">No selected placement offers have been recorded for your assigned department(s) yet.</p>
                        )}
                    </div>
                </section>

                <section className="faculty-section faculty-performance">
                    <div className="faculty-section-head performance-head">
                        <div><p className="faculty-section-kicker">STUDENT PROGRESS</p><h2>Student performance</h2>
                            <p className="faculty-description">Mock interview activity and readiness indicators for students in {branchLabel}.</p>
                        </div>
                        <span className="faculty-count">{visibleStudents.length} {visibleStudents.length === 1 ? "student" : "students"}</span>
                    </div>
                    <div className="faculty-year-filter" aria-label="Filter students by academic year">
                        {[
                            { value: "1", label: "FY", description: "First Year" },
                            { value: "2", label: "SY", description: "Second Year" },
                            { value: "3", label: "TY", description: "Third Year" },
                            { value: "4", label: "Final", description: "Final Year" }
                        ].map(year => (
                            <button
                                type="button"
                                key={year.value}
                                className={"faculty-year-filter-card" + (selectedStudyYear === year.value ? " active" : "")}
                                onClick={() => setSelectedStudyYear(year.value)}
                                aria-pressed={selectedStudyYear === year.value}
                            >
                                <span>{year.label}</span>
                                <strong>{yearCounts[year.value]}</strong>
                                <small>{year.description}</small>
                            </button>
                        ))}
                    </div>
                    <div className="faculty-year-filter-actions">
                        <span>Showing {selectedYearLabel}</span>
                        <button
                            type="button"
                            onClick={() => setSelectedStudyYear("all")}
                            className={selectedStudyYear === "all" ? "active" : ""}
                        >
                            All years · {students.length}
                        </button>
                    </div>
                    {visibleStudents.length === 0 ? (
                        <div className="faculty-empty">
                            <div className="faculty-empty-art">
                                <span className="person person-a" /><span className="person person-b" /><span className="person person-c" /><b>+</b>
                            </div>
                            <h3>{students.length === 0 ? "No students in your assigned department yet" : "No students in this academic year"}</h3>
                            <p>{students.length === 0
                                ? <>Students will appear here automatically when the Placement Officer adds them with the <strong>{branchLabel}</strong> branch assigned.</>
                                : "There are currently no students in the selected cohort."}</p>
                            <div className="faculty-empty-hint"><b>i</b> This dashboard only shows students from your assigned department.</div>
                        </div>
                    ) : (
                        <div className="faculty-table-wrap">
                            <table className="faculty-table">
                                <thead><tr><th>STUDENT</th><th>STUDY YEAR</th><th>GRADUATION</th><th>INTERVIEWS</th><th>COMPLETED</th><th>AVERAGE SCORE</th><th>ACCOUNT</th><th>PERFORMANCE</th></tr></thead>
                                <tbody>{visibleStudents.map(student => {
                                    const studentInitials = (student.name || "S").split(/\s+/).filter(Boolean).slice(0,2).map(p => p[0]).join("").toUpperCase();
                                    const hasScore = student.completedInterviews > 0;
                                    const score = Number(student.averageScore || 0);
                                    return <tr key={student._id}>
                                        <td><div className="faculty-student"><span>{studentInitials}</span><div><b>{student.name}</b><small>{student.email}</small></div></div></td>
                                        <td>{student.academicYearInfo?.yearLabel || "Needs review"}</td>
                                        <td>{student.graduationYear || "—"}</td>
                                        <td><b className="faculty-number">{student.interviewCount}</b></td>
                                        <td>{student.completedInterviews}</td>
                                        <td>{hasScore ? <div className="faculty-score"><b>{score.toFixed(1)}</b><span><i style={{width: Math.max(0,Math.min(score,100)) + "%"}} /></span></div> : <small className="faculty-muted">Not scored yet</small>}</td>
                                        <td><span className={student.isActive ? "faculty-status active" : "faculty-status inactive"}>{student.isActive ? "Active" : "Inactive"}</span></td>
                                        <td><button className="faculty-view-button" onClick={() => openStudentDetails(student._id)}>View details</button></td>
                                    </tr>;
                                })}</tbody>
                            </table>
                        </div>
                    )}
                </section>

                {detailModalOpen && createPortal((
                    <div className="faculty-modal-backdrop" role="presentation" onClick={() => { if (!detailLoading) { setSelectedStudent(null); setDetailError(""); } }}>
                        <section className="faculty-detail-modal" role="dialog" aria-modal="true" aria-label="Student performance details" onClick={event => event.stopPropagation()}>
                            <div className="faculty-detail-head">
                                <div><p className="faculty-section-kicker">STUDENT PERFORMANCE</p><h2>{selectedStudent?.student?.name || "Student details"}</h2>
                                    {selectedStudent?.student && <p>{selectedStudent.student.email} · {getDepartmentDisplayName(selectedStudent.student.branch)} · Graduation {selectedStudent.student.graduationYear || "—"}</p>}</div>
                                <button className="faculty-detail-close" onClick={() => { setSelectedStudent(null); setDetailError(""); }} disabled={detailLoading}>×</button>
                            </div>
                            {detailLoading ? <p className="faculty-detail-message">Loading student performance…</p> : detailError ? <p className="faculty-detail-error">{detailError}</p> : selectedStudent && (
                                <>
                                    <div className="faculty-detail-summary">
                                        <div><small>Total interviews</small><b>{selectedStudent.summary.totalInterviews}</b></div>
                                        <div><small>Completed</small><b>{selectedStudent.summary.completedInterviews}</b></div>
                                        <div><small>Average interview score</small><b>{Number(selectedStudent.summary.averageInterviewScore).toFixed(1)}/100</b></div>
                                        <div><small>Questions evaluated</small><b>{selectedStudent.summary.questionsEvaluated}</b></div>
                                    </div>
                                    <section className="faculty-student-skill-sources">
                                        <div className="faculty-student-skill-heading">
                                            <div>
                                                <h3>Student skill profile</h3>
                                                <p>Distinguish skills extracted from the active resume from other skills on the student's profile.</p>
                                            </div>
                                            <span>{selectedSkillSources.allSkills.length} total</span>
                                        </div>
                                        <div className="faculty-student-skill-grid">
                                            <div className="faculty-student-skill-group">
                                                <div className="faculty-student-skill-group-heading">
                                                    <strong>Resume-extracted skills</strong>
                                                    <span>{selectedSkillSources.resumeSkills.length}</span>
                                                </div>
                                                {selectedSkillSources.resumeSkills.length
                                                    ? <div className="faculty-student-skill-tags">{selectedSkillSources.resumeSkills.map(skill => <span className="faculty-student-skill-tag faculty-student-skill-tag-resume" key={skill}>{skill}</span>)}</div>
                                                    : <p className="faculty-student-skill-empty">No active resume skills available.</p>}
                                            </div>
                                            <div className="faculty-student-skill-group">
                                                <div className="faculty-student-skill-group-heading">
                                                    <strong>Other profile skills</strong>
                                                    <span>{selectedSkillSources.otherSkills.length}</span>
                                                </div>
                                                {selectedSkillSources.otherSkills.length
                                                    ? <div className="faculty-student-skill-tags">{selectedSkillSources.otherSkills.map(skill => <span className="faculty-student-skill-tag" key={skill}>{skill}</span>)}</div>
                                                    : <p className="faculty-student-skill-empty">No additional profile skills recorded.</p>}
                                            </div>
                                        </div>
                                    </section>
                                    <section className="faculty-resume-analysis">
                                        <div className="faculty-resume-analysis-heading">
                                            <h3>Resume analysis</h3>
                                            <p>Uploaded resume versions and extracted career information shared by this student.</p>
                                        </div>
                                        <ResumeAnalysisList
                                            resumes={selectedStudent.resumes || []}
                                            activeResumeId={selectedStudent.student.activeResumeId}
                                            emptyMessage="This student has not uploaded a resume yet."
                                        />
                                    </section>
                                    <h3 className="faculty-detail-subtitle">Interview history</h3>
                                    {selectedStudent.interviews.length === 0 ? <p className="faculty-detail-message">This student has not started a mock interview yet.</p> :
                                        selectedStudent.interviews.map(interview => (
                                            <article className="faculty-interview-card" key={interview._id}>
                                                <div className="faculty-interview-meta"><b>{interview.role}</b><span>{new Date(interview.createdAt).toLocaleDateString()}</span>
                                                    <strong>{interview.completed ? Number(interview.averageScore || 0).toFixed(1) + "/100" : "In progress"}</strong></div>
                                                <p className="faculty-interview-skills">Skills: {(interview.skills || []).join(", ") || "—"}</p>
                                                {(interview.history || []).map((item, index) => (
                                                    <div className="faculty-answer-review" key={index}>
                                                        <b>Q{index + 1}. {item.question?.question || "Question"}</b>
                                                        <p><strong>Student answer:</strong> {item.studentAnswer || "No answer recorded"}</p>
                                                        {item.evaluation && <><p><strong>Score:</strong> {Number(item.evaluation.score || 0).toFixed(1)}/100 · <strong>Feedback:</strong> {item.evaluation.feedback || "—"}</p>
                                                            <p><strong>Strengths:</strong> {(item.evaluation.strengths || []).join(", ") || "—"}</p>
                                                            <p><strong>Missing concepts:</strong> {(item.evaluation.missingConcepts || []).join(", ") || "—"}</p>
                                                            <p><strong>Suggested next topic:</strong> {item.evaluation.nextTopic || "—"}</p></>}
                                                    </div>
                                                ))}
                                            </article>
                                        ))
                                    }
                                    <section className="faculty-mentoring-section">
                                        <div className="faculty-mentoring-heading"><div><h3>Mentoring & follow-up</h3><p>Record guidance and track the student's next steps.</p></div></div>
                                        <form className="faculty-mentoring-form" onSubmit={saveMentorFeedback}>
                                            <label>Mentor feedback<textarea required maxLength={2000} value={mentorForm.feedback} onChange={e => setMentorForm(current => ({...current, feedback:e.target.value}))} placeholder="Write constructive feedback based on the student's performance..." /></label>
                                            <div className="faculty-mentor-fields">
                                                <label>Strengths <small>Separate items with commas</small><input value={mentorForm.strengths} onChange={e => setMentorForm(current => ({...current, strengths:e.target.value}))} placeholder="Good fundamentals, clear communication" /></label>
                                                <label>Areas to improve <small>Separate items with commas</small><input value={mentorForm.improvementAreas} onChange={e => setMentorForm(current => ({...current, improvementAreas:e.target.value}))} placeholder="Problem solving, SQL joins" /></label>
                                                <label className="faculty-mentor-wide">Action items <small>Separate items with commas</small><input value={mentorForm.actionItems} onChange={e => setMentorForm(current => ({...current, actionItems:e.target.value}))} placeholder="Solve 5 SQL problems, revise React hooks" /></label>
                                                <label>Follow-up date<input type="date" value={mentorForm.followUpDate} onChange={e => setMentorForm(current => ({...current, followUpDate:e.target.value}))} /></label>
                                            </div>
                                            {mentorError && <p className="faculty-detail-error">{mentorError}</p>}
                                            <button className="faculty-primary faculty-mentor-submit" type="submit" disabled={mentorSaving}>{mentorSaving ? "Saving…" : "Save mentoring note"}</button>
                                        </form>
                                        <h4 className="faculty-mentor-history-title">Previous mentoring notes</h4>
                                        {(selectedStudent.mentorFeedback || []).length === 0 ? <p className="faculty-detail-message">No mentoring notes recorded yet.</p> :
                                            selectedStudent.mentorFeedback.map(note => (
                                                <article className="faculty-mentor-note" key={note._id}>
                                                    <div className="faculty-mentor-note-top"><div><b>{note.facultyId?.name || "Faculty"}</b><small>{new Date(note.createdAt).toLocaleDateString()}</small></div>
                                                        <select aria-label="Mentoring progress status" value={note.status} onChange={e => updateMentorStatus(note._id, e.target.value)}>
                                                            <option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option>
                                                        </select>
                                                    </div>
                                                    <p>{note.feedback}</p>
                                                    {note.strengths?.length > 0 && <small><b>Strengths:</b> {note.strengths.join(", ")}</small>}
                                                    {note.improvementAreas?.length > 0 && <small><b>Improve:</b> {note.improvementAreas.join(", ")}</small>}
                                                    {note.actionItems?.length > 0 && <small><b>Action items:</b> {note.actionItems.join(", ")}</small>}
                                                    {note.followUpDate && <small><b>Follow-up:</b> {new Date(note.followUpDate).toLocaleDateString()}</small>}
                                                </article>
                                            ))
                                        }
                                    </section>
                                </>
                            )}
                        </section>
                    </div>
                ), document.body)}
                <footer className="faculty-footer"><b>Placement<span>360</span> · Faculty workspace</b><span>Helping every student move closer to career readiness.</span></footer>
            </div>
        </main></>
    );
}
