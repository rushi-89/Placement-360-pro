
import { useEffect, useState } from "react";
import { Code2, Plus, X, Globe, Briefcase, GitBranch, ExternalLink, Braces, Database, Cpu, Cloud, Terminal, FileCode2, Layers, BookOpen, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { getStudentProfile, updateStudentProfile } from "../services/studentService";
import { changePassword } from "../services/authService";
import { apiRequest } from "../services/api";
import ResumeAnalysisList from "../components/ResumeAnalysisList";
import "./StudentProfile.css";
import StudentSidebar from "../components/StudentSidebar";
import GithubIntegrationCard from "../components/GithubIntegrationCard";
import { getDepartmentDisplayName } from "../constants/departments";
import { ResumeSectionSkeleton } from "../components/SkeletonLoader";

function StudentProfile() {
    const navigate = useNavigate();

    const [student, setStudent] = useState(
        JSON.parse(localStorage.getItem("user")) || {}
    );

    const [formData, setFormData] = useState({
        name: student.name || "",
        branch: student.branch || "",
        graduationYear: student.graduationYear || "",
        cgpa: student.cgpa ?? "",
        skills: student.skills || [],
        platforms: student.platforms || []
    });
    const [skillInput, setSkillInput] = useState("");
    const [platformModalOpen, setPlatformModalOpen] = useState(false);
    const [platformDraft, setPlatformDraft] = useState({ platformName: "", profileUrl: "" });
    const [platformError, setPlatformError] = useState("");

    const [resumeData, setResumeData] = useState({ resumes: [], activeResume: null });
    const [resumeLoading, setResumeLoading] = useState(true);
    const [resumeError, setResumeError] = useState("");

    useEffect(() => {
        let active = true;
        getStudentProfile()
            .then(data => {
                if (!active || !data.student) return;
                setStudent(current => ({ ...current, ...data.student }));
                localStorage.setItem("user", JSON.stringify({
                    ...(JSON.parse(localStorage.getItem("user")) || {}),
                    ...data.student
                }));
            })
            .catch(err => console.error("Unable to refresh student profile:", err));
        return () => { active = false; };
    }, []);

    useEffect(() => {
        let active = true;
        apiRequest("/students/me/resumes")
            .then(data => {
                if (!active) return;
                setResumeData({ resumes: data.resumes || [], activeResume: data.activeResume || null });
            })
            .catch(err => {
                if (active) setResumeError(err.message || "Unable to load resume analyses.");
            })
            .finally(() => {
                if (active) setResumeLoading(false);
            });
        return () => { active = false; };
    }, []);

    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    // Change Password States
    const [passwordData, setPasswordData] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
    });

    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleEdit = () => {
        setFormData({
            name: student.name || "",
            branch: student.branch || "",
            graduationYear: student.graduationYear || "",
            cgpa: student.cgpa ?? "",
            skills: [...(student.skills || [])],
            platforms: [...(student.platforms || [])]
        });
        setSkillInput("");

        setMessage("");
        setError("");
        setIsEditing(true);
    };

    const handleCancel = () => {
        setIsEditing(false);
        setMessage("");
        setError("");
    };

    const handleSave = async (e) => {
        e.preventDefault();

        setLoading(true);
        setMessage("");
        setError("");

        try {
            const profileData = {
                name: formData.name,
                cgpa: formData.cgpa === "" ? null : Number(formData.cgpa),
                skills: formData.skills,
                platforms: formData.platforms
            };

            const previousStudent = student;
            const optimisticStudent = {
                ...student,
                ...profileData,
                skills: profileData.skills
            };

            setStudent(optimisticStudent);
            localStorage.setItem("user", JSON.stringify(optimisticStudent));
            setIsEditing(false);
            setMessage("Profile updated.");

            try {
                const data = await updateStudentProfile(profileData);
                const savedStudent = { ...optimisticStudent, ...data.student };
                setStudent(savedStudent);
                localStorage.setItem("user", JSON.stringify(savedStudent));
                setMessage("Profile updated successfully!");
            } catch (err) {
                setStudent(previousStudent);
                localStorage.setItem("user", JSON.stringify(previousStudent));
                setIsEditing(true);
                throw err;
            }

        } catch (err) {
            setMessage("");
            setError(`${err.message || "Unable to update profile."} Your previous profile was restored.`);
        } finally {
            setLoading(false);
        }
    };

    const addSkill = () => {
        const skill = skillInput.trim().replace(/\s+/g, " ");
        if (!skill) return;
        if (formData.skills.some(item => item.toLowerCase() === skill.toLowerCase())) {
            setSkillInput("");
            return;
        }
        setFormData(current => ({ ...current, skills: [...current.skills, skill] }));
        setSkillInput("");
    };

    const removeSkill = (skillToRemove) => {
        setFormData(current => ({
            ...current,
            skills: current.skills.filter(skill => skill !== skillToRemove)
        }));
    };

    const addPlatform = (e) => {
        e.preventDefault();
        setPlatformError("");
        const platformName = platformDraft.platformName.trim();
        let profileUrl = platformDraft.profileUrl.trim();
        if (!platformName || !profileUrl) {
            setPlatformError("Enter both the platform name and profile URL.");
            return;
        }
        if (!/^https?:\/\//i.test(profileUrl)) profileUrl = `https://${profileUrl}`;
        try {
            const parsed = new URL(profileUrl);
            if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
            profileUrl = parsed.toString();
        } catch {
            setPlatformError("Enter a valid profile URL, such as https://www.linkedin.com/in/your-name");
            return;
        }
        if (formData.platforms.some(item => item.platformName.toLowerCase() === platformName.toLowerCase())) {
            setPlatformError("This platform has already been added.");
            return;
        }
        setFormData(current => ({
            ...current,
            platforms: [...current.platforms, { platformName, profileUrl }]
        }));
        setPlatformDraft({ platformName: "", profileUrl: "" });
        setPlatformModalOpen(false);
    };

    const removePlatform = (platformName) => {
        setFormData(current => ({
            ...current,
            platforms: current.platforms.filter(item => item.platformName !== platformName)
        }));
    };

    const getSkillIcon = (skill) => {
        const value = skill.toLowerCase();
        if (/react|javascript|typescript|node|html|css|vue|angular|next/.test(value)) return <Braces size={17} />;
        if (/python|java|c\\+\\+|c#|programming|kotlin|swift/.test(value)) return <FileCode2 size={17} />;
        if (/sql|mongo|database|postgres|mysql/.test(value)) return <Database size={17} />;
        if (/aws|azure|gcp|cloud|devops|docker/.test(value)) return <Cloud size={17} />;
        if (/ai|machine learning|deep learning|data science/.test(value)) return <Cpu size={17} />;
        if (/git|github|linux|terminal/.test(value)) return <Terminal size={17} />;
        if (/design|figma|ui|ux/.test(value)) return <Layers size={17} />;
        return <Code2 size={17} />;
    };

    const getPlatformIcon = (name) => {
        const value = name.toLowerCase();
        if (value.includes("linkedin")) return <Briefcase size={22} />;
        if (value.includes("github")) return <GitBranch size={22} />;
        if (value.includes("leetcode")) return <Code2 size={22} />;
        if (value.includes("codechef") || value.includes("codeforces") || value.includes("hackerrank")) return <Trophy size={22} />;
        if (value.includes("medium") || value.includes("blog")) return <BookOpen size={22} />;
        return <Globe size={22} />;
    };

    // Handle Password Input
    const handlePasswordChange = (e) => {
        setPasswordData({
            ...passwordData,
            [e.target.name]: e.target.value
        });
    };

    // Submit Change Password Form
    const handleChangePassword = async (e) => {
        e.preventDefault();

        setPasswordMessage("");
        setPasswordError("");

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setPasswordError("New password and confirmation do not match.");
            return;
        }

        if (passwordData.newPassword.length < 6) {
            setPasswordError("New password must be at least 6 characters long.");
            return;
        }

        setPasswordLoading(true);

        try {
            await changePassword({
                currentPassword: passwordData.currentPassword,
                newPassword: passwordData.newPassword
            });

            setPasswordMessage("Password changed successfully!");

            setPasswordData({
                currentPassword: "",
                newPassword: "",
                confirmPassword: ""
            });

        } catch (err) {
            setPasswordError(err.message || "Unable to change password.");
        } finally {
            setPasswordLoading(false);
        }
    };

    return (
        <><StudentSidebar /><div className="profile-page">
            <div className="profile-header">

                <h1>My Profile</h1>
                <p>View and manage your academic and personal information.</p>
            </div>

            <div className="profile-card">
                <div className="profile-avatar">
                    {student.name?.charAt(0)?.toUpperCase() || "S"}
                </div>

                <h2>{student.name || "Student"}</h2>
                <p>{student.email || "Email not available"}</p>

                {message && (
                    <p className="profile-success">{message}</p>
                )}

                {error && (
                    <p className="profile-error">{error}</p>
                )}

                {!isEditing ? (
                    <>
                        <div className="profile-details">
                            <div>
                                <span>Branch</span>
                                <strong>{student.branch ? getDepartmentDisplayName(student.branch) : "Not available"}</strong>
                            </div>

                            <div>
                                <span>Graduation Year</span>
                                <strong>
                                    {student.graduationYear || "Not available"}
                                </strong>
                            </div>

                            <div>
                                <span>CGPA</span>
                                <strong>{student.cgpa != null ? Number(student.cgpa).toFixed(2) : "Not provided"}</strong>
                            </div>

                            <div className="profile-skills-detail">
                                <span>Skills</span>
                                <div className="profile-skill-list">
                                    {student.skills?.length ? student.skills.map(skill => (
                                        <span className="profile-skill-chip" key={skill}>
                                            {getSkillIcon(skill)} {skill}
                                        </span>
                                    )) : <strong>No skills added</strong>}
                                </div>
                            </div>
                            <div className="profile-platforms-detail">
                                <span>Platforms</span>
                                <div className="profile-platform-list">
                                    {student.platforms?.length ? student.platforms.map(platform => (
                                        <a
                                            className="profile-platform-icon"
                                            href={platform.profileUrl}
                                            key={platform.platformName}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`Open ${platform.platformName} profile`}
                                            title={platform.platformName}
                                        >
                                            {getPlatformIcon(platform.platformName)}
                                            <span>{platform.platformName}</span>
                                            <ExternalLink size={12} />
                                        </a>
                                    )) : <strong>No platforms added</strong>}
                                </div>
                            </div>
                        </div>

                        <button
                            className="profile-edit-btn"
                            onClick={handleEdit}
                        >
                            ✎ Edit Profile
                        </button>
                    </>
                ) : (
                    <form className="profile-edit-form" onSubmit={handleSave}>
                        <label>
                            Full Name
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                            />
                        </label>

                        <label>
                            Email
                            <input
                                type="email"
                                value={student.email || ""}
                                disabled
                            />
                        </label>

                        <label>
                            Branch
                            <input
                                type="text"
                                value={student.branch ? getDepartmentDisplayName(student.branch) : "Not recorded"}
                                disabled
                            />
                            <small>Official branch details are maintained by the Placement Office. Contact them to request a correction.</small>
                        </label>

                        <label>
                            Graduation Year
                            <input
                                type="text"
                                value={student.graduationYear || "Not recorded"}
                                disabled
                            />
                            <small>Graduation year determines your academic-year dashboard and can only be corrected by the Placement Office.</small>
                        </label>

                        <label>
                            CGPA (out of 10)
                            <input type="number" name="cgpa" value={formData.cgpa} onChange={handleChange} min="0" max="10" step="0.01" placeholder="e.g. 8.25" />
                            <small>Enter your current cumulative CGPA. Leave blank if not available.</small>
                        </label>

                        <div className="profile-editor-section">
                            <label htmlFor="profile-skill-input">Skills</label>
                            <div className="profile-skill-entry">
                                <input
                                    id="profile-skill-input"
                                    type="text"
                                    value={skillInput}
                                    onChange={event => setSkillInput(event.target.value)}
                                    onKeyDown={event => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            addSkill();
                                        }
                                    }}
                                    placeholder="Type a skill, e.g. React or Python"
                                />
                                <button type="button" className="profile-add-btn" onClick={addSkill}>
                                    <Plus size={16} /> Add skill
                                </button>
                            </div>
                            <small>Add each skill separately. A matching icon appears automatically.</small>
                            <div className="profile-skill-list profile-skill-list-edit">
                                {formData.skills.map(skill => (
                                    <span className="profile-skill-chip" key={skill}>
                                        {getSkillIcon(skill)} {skill}
                                        <button type="button" aria-label={`Remove ${skill}`} onClick={() => removeSkill(skill)}><X size={14} /></button>
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="profile-editor-section">
                            <div className="profile-platform-heading">
                                <div>
                                    <label>Platforms</label>
                                    <small>Add your professional and coding profiles. Each icon opens your profile.</small>
                                </div>
                                <button type="button" className="profile-add-btn" onClick={() => {
                                    setPlatformDraft({ platformName: "", profileUrl: "" });
                                    setPlatformError("");
                                    setPlatformModalOpen(true);
                                }}>
                                    <Plus size={16} /> Add platform
                                </button>
                            </div>
                            <div className="profile-platform-list profile-platform-list-edit">
                                {formData.platforms.map(platform => (
                                    <span className="profile-platform-icon profile-platform-edit-item" key={platform.platformName}>
                                        {getPlatformIcon(platform.platformName)}
                                        <span>{platform.platformName}</span>
                                        <button type="button" aria-label={`Remove ${platform.platformName}`} onClick={() => removePlatform(platform.platformName)}><X size={14} /></button>
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="profile-form-buttons">
                            <button type="submit" disabled={loading}>
                                Save Changes
                            </button>

                            <button
                                type="button"
                                onClick={handleCancel}
                                disabled={loading}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}
            </div>

            <section className="profile-card resume-profile-card">
                <div className="resume-profile-heading">
                    <div>
                        <h2>Resume analysis & skill profile</h2>
                        <p>Each uploaded version keeps its own extracted skills, projects and experience. Your active resume controls the resume-derived skills used for preparation.</p>
                    </div>
                    <Link to="/resume-analyzer" className="resume-profile-manage">Manage resumes</Link>
                </div>
                {resumeLoading ? <ResumeSectionSkeleton /> :
                    resumeError ? <p className="profile-error">{resumeError}</p> :
                    <ResumeAnalysisList resumes={resumeData.resumes} activeResumeId={resumeData.activeResume?._id} />}
            </section>

            <GithubIntegrationCard />

            {platformModalOpen && (
                <div className="platform-modal-backdrop" role="presentation" onMouseDown={event => {
                    if (event.target === event.currentTarget) setPlatformModalOpen(false);
                }}>
                    <div className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-modal-title">
                        <button type="button" className="platform-modal-close" aria-label="Close dialog" onClick={() => setPlatformModalOpen(false)}><X size={19} /></button>
                        <div className="platform-modal-icon"><Globe size={22} /></div>
                        <h2 id="platform-modal-title">Add a platform</h2>
                        <p>Add a link to your public profile. It will appear as a clickable icon on your profile.</p>
                        <form onSubmit={addPlatform}>
                            <label>
                                Platform name
                                <input
                                    autoFocus
                                    value={platformDraft.platformName}
                                    onChange={event => setPlatformDraft(current => ({ ...current, platformName: event.target.value }))}
                                    placeholder="e.g. LinkedIn, LeetCode, GitHub"
                                    maxLength={60}
                                    required
                                />
                            </label>
                            <label>
                                Profile URL
                                <input
                                    type="url"
                                    value={platformDraft.profileUrl}
                                    onChange={event => setPlatformDraft(current => ({ ...current, profileUrl: event.target.value }))}
                                    placeholder="https://..."
                                    required
                                />
                            </label>
                            {platformError && <p className="profile-error" role="alert">{platformError}</p>}
                            <div className="platform-modal-actions">
                                <button type="button" onClick={() => setPlatformModalOpen(false)}>Cancel</button>
                                <button type="submit"><Plus size={16} /> Add platform</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Change Password Section */}
            <div className="profile-card password-card">
                <h2>Change Password</h2>
                <p>Update your account password to keep it secure.</p>

                {passwordMessage && (
                    <p className="profile-success">{passwordMessage}</p>
                )}

                {passwordError && (
                    <p className="profile-error">{passwordError}</p>
                )}

                <form
                    className="profile-edit-form"
                    onSubmit={handleChangePassword}
                >
                    <label>
                        Current Password
                        <input
                            type="password"
                            name="currentPassword"
                            value={passwordData.currentPassword}
                            onChange={handlePasswordChange}
                            placeholder="Enter current password"
                            required
                        />
                    </label>

                    <label>
                        New Password
                        <input
                            type="password"
                            name="newPassword"
                            value={passwordData.newPassword}
                            onChange={handlePasswordChange}
                            placeholder="Enter new password"
                            minLength="6"
                            required
                        />
                    </label>

                    <label>
                        Confirm New Password
                        <input
                            type="password"
                            name="confirmPassword"
                            value={passwordData.confirmPassword}
                            onChange={handlePasswordChange}
                            placeholder="Confirm new password"
                            minLength="6"
                            required
                        />
                    </label>

                    <div className="profile-form-buttons">
                        <button type="submit" disabled={passwordLoading}>
                            {passwordLoading
                                ? "Changing Password..."
                                : "Change Password"}
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setPasswordData({
                                    currentPassword: "",
                                    newPassword: "",
                                    confirmPassword: ""
                                });
                                setPasswordMessage("");
                                setPasswordError("");
                            }}
                            disabled={passwordLoading}
                        >
                            Clear
                        </button>
                    </div>
                </form>
            </div>
        </div></>
    );
}

export default StudentProfile;
