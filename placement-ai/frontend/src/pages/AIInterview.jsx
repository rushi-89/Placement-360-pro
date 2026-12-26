import { apiRequest } from "../services/api";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AIInterview.css";
import StudentSidebar from "../components/StudentSidebar";
import { getDepartmentDisplayName, normalizeDepartment } from "../constants/departments";

const DEPARTMENT_INTERVIEW_OPTIONS = {
    CSE: { roles: ["Software Engineer", "AI / ML Engineer", "Data Engineer", "Cybersecurity Engineer"], skills: ["Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "Python", "Java", "C++", "AI / Machine Learning", "Web Development"] },
    IT: { roles: ["Software Engineer", "Cloud Engineer", "Cybersecurity Analyst", "Full Stack Developer"], skills: ["Programming", "DBMS", "Computer Networks", "Operating Systems", "Cloud Computing", "Cybersecurity", "Web Technologies", "Python", "Java", "DevOps"] },
    ENTC: { roles: ["Embedded Systems Engineer", "Electronics Engineer", "VLSI Design Engineer", "Telecom Engineer"], skills: ["Analog Electronics", "Digital Electronics", "Microprocessors", "Microcontrollers", "Embedded C", "VLSI", "Communication Systems", "Signals and Systems", "IoT", "PCB Design"] },
    Mechanical: { roles: ["Mechanical Design Engineer", "Production Engineer", "Automotive Engineer", "Robotics Engineer"], skills: ["Engineering Mechanics", "Strength of Materials", "Thermodynamics", "Fluid Mechanics", "Manufacturing Processes", "Machine Design", "CAD / CAM", "Robotics", "Metrology", "Heat Transfer"] },
    Electrical: { roles: ["Electrical Design Engineer", "Power Systems Engineer", "Control Systems Engineer", "EV Systems Engineer"], skills: ["Circuit Theory", "Electrical Machines", "Power Systems", "Power Electronics", "Control Systems", "Electrical Measurements", "Renewable Energy", "PLC / SCADA", "Electric Vehicles", "Protection Systems"] },
    Civil: { roles: ["Civil Site Engineer", "Structural Engineer", "Transportation Engineer", "Construction Engineer"], skills: ["Structural Analysis", "RCC Design", "Steel Structures", "Geotechnical Engineering", "Surveying", "Transportation Engineering", "Fluid Mechanics", "Construction Management", "Concrete Technology", "Environmental Engineering"] },
    Chemical: { roles: ["Process Engineer", "Chemical Plant Engineer", "Quality Engineer", "Production Engineer"], skills: ["Chemical Process Calculations", "Mass Transfer", "Heat Transfer", "Fluid Mechanics", "Chemical Reaction Engineering", "Process Control", "Thermodynamics", "Process Equipment", "Plant Design", "Process Safety"] },
    Instrumentation: { roles: ["Instrumentation Engineer", "Automation Engineer", "Control Systems Engineer", "Process Control Engineer"], skills: ["Sensors and Transducers", "Measurement Systems", "Control Systems", "Industrial Instrumentation", "PLC", "SCADA", "Process Control", "Signal Conditioning", "Calibration", "Industrial Automation"] },
    Textile: { roles: ["Textile Process Engineer", "Textile Quality Engineer", "Production Engineer", "Technical Textiles Engineer"], skills: ["Textile Fibres", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Chemical Processing", "Textile Testing", "Knitting", "Weaving", "Garment Technology", "Technical Textiles", "Textile Machinery"] }
};

function AIInterview() {
    const navigate = useNavigate();
    const student = useMemo(() => {
        try { return JSON.parse(localStorage.getItem("user") || "{}"); }
        catch { return {}; }
    }, []);
    const department = normalizeDepartment(student.branch);
    const departmentOptions = DEPARTMENT_INTERVIEW_OPTIONS[department];
    const [role, setRole] = useState(departmentOptions?.roles[0] || "");
    const [skills, setSkills] = useState(() => {
        if (!departmentOptions) return [];
        const profileSkills = Array.isArray(student.skills) ? student.skills : [];
        const matchingSkills = departmentOptions.skills.filter(skill =>
            profileSkills.some(saved => saved.toLowerCase() === skill.toLowerCase())
        );
        return matchingSkills.length ? matchingSkills : departmentOptions.skills.slice(0, 5);
    });
    const [difficulty, setDifficulty] = useState("medium");
    const [totalQuestions, setTotalQuestions] = useState(5);
    const [loading, setLoading] = useState(false);

    const handleSkillChange = skill => setSkills(previous =>
        previous.includes(skill) ? previous.filter(item => item !== skill) : [...previous, skill]
    );

    const handleStartInterview = async () => {
        if (!departmentOptions) {
            alert("Your department is missing or not supported. Please update your branch in My Profile before starting an interview.");
            return;
        }
        if (!role.trim() || skills.length === 0) {
            alert("Please select a target role and at least one department skill.");
            return;
        }
        try {
            setLoading(true);
            if (!localStorage.getItem("token")) {
                alert("Please login first.");
                navigate("/login");
                return;
            }
            const data = await apiRequest("/interviews/start", {
                method: "POST",
                body: JSON.stringify({ role, skills, difficulty, totalQuestions })
            });
            navigate("/interview-session", {
                state: {
                    interviewId: data.interviewId,
                    role: data.role,
                    department: data.department,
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
        <>
            <StudentSidebar />
            <div className="ai-interview-page">
                <header className="interview-header"><h2>Placement <span>360</span></h2></header>
                <main className="interview-setup">
                    <div className="interview-intro">
                        <span>DEPARTMENT-AWARE AI PREPARATION</span>
                        <h1>AI Mock Interview</h1>
                        <p>Practice with questions generated and evaluated for your engineering discipline.</p>
                    </div>
                    <div className="interview-form">
                        <div className="department-interview-banner">
                            <span>YOUR DETECTED DEPARTMENT</span>
                            <strong>{department ? getDepartmentDisplayName(department) : "Branch not set"}</strong>
                            <p>{departmentOptions ? "Your branch is taken from your saved student profile. Questions and evaluation will follow this department." : "Update your branch in My Profile to enable relevant interview questions."}</p>
                        </div>

                        {departmentOptions ? <>
                            <div className="form-group">
                                <label>Target Job Role</label>
                                <select value={role} onChange={event => setRole(event.target.value)}>
                                    {departmentOptions.roles.map(option => <option key={option} value={option}>{option}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Department Skills</label>
                                <p>Select the areas you want the AI interviewer to assess.</p>
                                <div className="skills-container">
                                    {departmentOptions.skills.map(skill => (
                                        <button type="button" key={skill} className={skills.includes(skill) ? "skill-option selected" : "skill-option"} onClick={() => handleSkillChange(skill)}>
                                            {skills.includes(skill) ? "✓ " : "+ "}{skill}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Difficulty Level</label>
                                    <select value={difficulty} onChange={event => setDifficulty(event.target.value)}>
                                        <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Number of Questions</label>
                                    <select value={totalQuestions} onChange={event => setTotalQuestions(Number(event.target.value))}>
                                        {[3, 5, 10, 15, 20].map(count => <option key={count} value={count}>{count} Questions</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="interview-info">
                                <h3>Interview Overview</h3>
                                <p>Department: {getDepartmentDisplayName(department)}</p>
                                <p>Role: {role}</p>
                                <p>Skills selected: {skills.length}</p>
                                <p>Difficulty: {difficulty}</p>
                                <p>Total questions: {totalQuestions}</p>
                            </div>
                            <button className="start-interview-main" onClick={handleStartInterview} disabled={loading || skills.length === 0}>
                                {loading ? "Generating Your First Question..." : "Start Department-Specific Interview →"}
                            </button>
                        </> : <button className="start-interview-main" onClick={() => navigate("/student-profile")}>Update My Branch →</button>}
                    </div>
                </main>
            </div>
        </>
    );
}
export default AIInterview;
