
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { updateStudentProfile } from "../services/studentService";
import { changePassword } from "../services/authService";
import "./StudentProfile.css";
import StudentSidebar from "../components/StudentSidebar";
import { DEPARTMENTS, normalizeDepartment, getDepartmentDisplayName } from "../constants/departments";

function StudentProfile() {
    const navigate = useNavigate();

    const [student, setStudent] = useState(
        JSON.parse(localStorage.getItem("user")) || {}
    );

    const [formData, setFormData] = useState({
        name: student.name || "",
        branch: normalizeDepartment(student.branch || ""),
        graduationYear: student.graduationYear || "",
        cgpa: student.cgpa ?? "",
        skills: student.skills?.join(", ") || ""
    });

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
            branch: normalizeDepartment(student.branch || ""),
            graduationYear: student.graduationYear || "",
            cgpa: student.cgpa ?? "",
            skills: student.skills?.join(", ") || ""
        });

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
                branch: formData.branch,
                graduationYear: Number(formData.graduationYear),
                cgpa: formData.cgpa === "" ? null : Number(formData.cgpa),
                skills: formData.skills
                    .split(",")
                    .map(skill => skill.trim())
                    .filter(Boolean)
            };

            const previousStudent = student;
            const optimisticStudent = {
                ...student,
                ...profileData,
                branch: profileData.branch,
                skills: profileData.skills
            };

            setStudent(optimisticStudent);
            localStorage.setItem("user", JSON.stringify(optimisticStudent));
            setIsEditing(false);
            setMessage("Profile updated. Saving…");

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
                <button onClick={() => navigate("/dashboard")}>
                    ← Back to Dashboard
                </button>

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

                            <div>
                                <span>Skills</span>
                                <strong>
                                    {student.skills?.length
                                        ? student.skills.join(", ")
                                        : "No skills added"}
                                </strong>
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
                            <select
                                name="branch"
                                value={normalizeDepartment(formData.branch)}
                                onChange={handleChange}
                            >
                                <option value="">Select your department</option>
                                {DEPARTMENTS.map(department => (
                                    <option value={department} key={department}>
                                        {getDepartmentDisplayName(department)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Graduation Year
                            <input
                                type="number"
                                name="graduationYear"
                                value={formData.graduationYear}
                                onChange={handleChange}
                                min="2020"
                                max="2100"
                                required
                            />
                        </label>

                        <label>
                            CGPA (out of 10)
                            <input type="number" name="cgpa" value={formData.cgpa} onChange={handleChange} min="0" max="10" step="0.01" placeholder="e.g. 8.25" />
                            <small>Enter your current cumulative CGPA. Leave blank if not available.</small>
                        </label>

                        <label>
                            Skills
                            <textarea
                                name="skills"
                                value={formData.skills}
                                onChange={handleChange}
                                placeholder="React, JavaScript, Node.js"
                                rows="3"
                            />
                            <small>Separate skills with commas.</small>
                        </label>

                        <div className="profile-form-buttons">
                            <button type="submit" disabled={loading}>
                                {loading ? "Saving..." : "Save Changes"}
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
