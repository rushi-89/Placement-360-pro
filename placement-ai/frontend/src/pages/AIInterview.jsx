import { apiRequest } from "../services/api";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AIInterview.css";
import StudentSidebar from "../components/StudentSidebar";

function AIInterview() {
    const navigate = useNavigate();

    const [role, setRole] = useState("Frontend Developer");
    const [skills, setSkills] = useState([
        "HTML",
        "CSS",
        "JavaScript",
        "React"
    ]);
    const [difficulty, setDifficulty] = useState("medium");
    const [totalQuestions, setTotalQuestions] = useState(5);

    // Loading state
    const [loading, setLoading] = useState(false);

    const availableSkills = [
        "HTML",
        "CSS",
        "JavaScript",
        "React",
        "Node.js",
        "MongoDB",
        "Python",
        "Java",
        "C++",
        "SQL"
    ];

    // Handle skill selection
    const handleSkillChange = (skill) => {
        setSkills((previous) =>
            previous.includes(skill)
                ? previous.filter((item) => item !== skill)
                : [...previous, skill]
        );
    };

    // Start AI Interview

const handleStartInterview = async () => {
    if (!role.trim() || skills.length === 0) {
        alert("Please select a role and at least one skill.");
        return;
    }

    try {
        setLoading(true);

        const token = localStorage.getItem("token");

        if (!token) {
            alert("Please login first.");
            navigate("/login");
            return;
        }

        const data = await apiRequest("/interviews/start", {
            method: "POST",
            body: JSON.stringify({
                role,
                skills,
                difficulty,
                totalQuestions
            })
        });

        navigate("/interview-session", {
            state: {
                interviewId: data.interviewId,
                role: data.role,
                totalQuestions: data.totalQuestions,
                firstQuestion: data.question
            }
        });

    } catch (error) {
        console.error("Interview start error:", error);
        alert(error.message || "Something went wrong.");
    } finally {
        setLoading(false);
    }
};



    return (
        <><StudentSidebar /><div className="ai-interview-page">

            <header className="interview-header">
                <button onClick={() => navigate("/dashboard")}>
                    ← Back to Dashboard
                </button>

                <h2>Placement <span>360</span></h2>
            </header>

            <main className="interview-setup">

                <div className="interview-intro">
                    <span>AI POWERED PREPARATION</span>
                    <h1>AI Mock Interview</h1>
                    <p>
                        Practice real-world interview questions
                        and improve your placement readiness.
                    </p>
                </div>

                <div className="interview-form">

                    <div className="form-group">
                        <label>Target Job Role</label>

                        <select
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                        >
                            <option>Frontend Developer</option>
                            <option>Backend Developer</option>
                            <option>Full Stack Developer</option>
                            <option>Python Developer</option>
                            <option>Java Developer</option>
                            <option>Software Engineer</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Select Your Skills</label>

                        <p>Choose the skills you want to be interviewed on.</p>

                        <div className="skills-container">
                            {availableSkills.map((skill) => (
                                <button
                                    type="button"
                                    key={skill}
                                    className={
                                        skills.includes(skill)
                                            ? "skill-option selected"
                                            : "skill-option"
                                    }
                                    onClick={() => handleSkillChange(skill)}
                                >
                                    {skills.includes(skill) ? "✓ " : "+ "}
                                    {skill}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="form-row">

                        <div className="form-group">
                            <label>Difficulty Level</label>

                            <select
                                value={difficulty}
                                onChange={(e) => setDifficulty(e.target.value)}
                            >
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Number of Questions</label>

                            <select
                                value={totalQuestions}
                                onChange={(e) =>
                                    setTotalQuestions(Number(e.target.value))
                                }
                            >
                                <option value={3}>3 Questions</option>
                                <option value={5}>5 Questions</option>
                                <option value={10}>10 Questions</option>
                                <option value={15}>15 Questions</option>
                                <option value={20}>20 Questions</option>
                            </select>
                        </div>

                    </div>

                    <div className="interview-info">
                        <h3>Interview Overview</h3>
                        <p>Role: {role}</p>
                        <p>Skills selected: {skills.length}</p>
                        <p>Difficulty: {difficulty}</p>
                        <p>Total questions: {totalQuestions}</p>
                    </div>

                    <button
                        className="start-interview-main"
                        onClick={handleStartInterview}
                        disabled={loading}
                    >
                        {loading
                            ? "Generating First Question..."
                            : "Start AI Interview →"}
                    </button>

                </div>

            </main>
        </div></>
    );
}

export default AIInterview;
