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
const ALL_ROLES = [...new Set(Object.values(DEPARTMENT_INTERVIEW_OPTIONS).flatMap(item => item.roles))].sort();
const ALL_SKILLS = [...new Set(Object.values(DEPARTMENT_INTERVIEW_OPTIONS).flatMap(item => item.skills))].sort();

function AIInterview() {
    const navigate = useNavigate();
    const student = useMemo(() => {
        try { return JSON.parse(localStorage.getItem("user") || "{}"); }
        catch { return {}; }
    }, []);
    const department = normalizeDepartment(student.branch);
    const departmentOptions = DEPARTMENT_INTERVIEW_OPTIONS[department];
    const [role, setRole] = useState(departmentOptions?.roles[0] || "");
    const [skills, setSkills] = useState(() => departmentOptions?.skills.slice(0, 5) || []);
    const [roleSearch, setRoleSearch] = useState("");
    const [skillSearch, setSkillSearch] = useState("");
    const [difficulty, setDifficulty] = useState("medium");
    const [totalQuestions, setTotalQuestions] = useState(5);
    const [loading, setLoading] = useState(false);

    const roleMatches = useMemo(() => {
        const query = roleSearch.trim().toLowerCase();
        if (!query) return ALL_ROLES.slice(0, 8);
        return ALL_ROLES.filter(item => item.toLowerCase().includes(query)).slice(0, 8);
    }, [roleSearch]);
    const skillMatches = useMemo(() => {
        const query = skillSearch.trim().toLowerCase();
        const source = departmentOptions
            ? [...departmentOptions.skills, ...ALL_SKILLS.filter(item => !departmentOptions.skills.includes(item))]
            : ALL_SKILLS;
        if (!query) return source.filter(item => !skills.includes(item)).slice(0, 10);
        return source.filter(item => item.toLowerCase().includes(query) && !skills.includes(item)).slice(0, 10);
    }, [skillSearch, skills, departmentOptions]);

    const addSkill = value => {
        const skill = String(value || "").trim();
        if (!skill || skills.some(item => item.toLowerCase() === skill.toLowerCase()) || skills.length >= 15) return;
        setSkills(previous => [...previous, skill]);
        setSkillSearch("");
    };
    const removeSkill = skill => setSkills(previous => previous.filter(item => item !== skill));

    const handleStartInterview = async () => {
        if (!department) {
            alert("Your saved student profile does not have a supported branch. Please update your branch in My Profile.");
            return;
        }
        if (!role.trim() || skills.length === 0) {
            alert("Enter a target role and select at least one skill.");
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
                body: JSON.stringify({ role: role.trim(), skills, difficulty, totalQuestions })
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
                        <span>PERSONALISED AI PREPARATION</span>
                        <h1>AI Mock Interview</h1>
                        <p>Choose any role and skills you want to practise. Your academic department is used as context, while your interview can cover other domains too.</p>
                    </div>
                    <div className="interview-form">
                        <div className="department-interview-banner">
                            <span>YOUR DETECTED DEPARTMENT</span>
                            <strong>{department ? getDepartmentDisplayName(department) : "Branch not set"}</strong>
                            <p>This is read from your saved student profile and is included in the AI interview context. You can still practise skills from any engineering or technology domain.</p>
                        </div>
                        {department ? <>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-role-search">Target Job Role</label>
                                <input id="interview-role-search" type="text" value={roleSearch} placeholder="Search or type a role, e.g. Production Engineer" onChange={event => { setRoleSearch(event.target.value); setRole(event.target.value); }} />
                                {roleMatches.length > 0 && <div className="interview-suggestions" aria-label="Matching job roles">
                                    {roleMatches.map(option => <button type="button" key={option} onClick={() => { setRole(option); setRoleSearch(""); }}>{option}</button>)}
                                </div>}
                                <small>Search roles across all departments or enter your own role.</small>
                            </div>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-skill-search">Skills to Assess</label>
                                <div className="interview-skill-entry">
                                    <input id="interview-skill-search" type="text" value={skillSearch} placeholder="Search a skill, e.g. production planning, Python, CAD..." onChange={event => setSkillSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSkill(skillMatches[0] || skillSearch); } }} />
                                    <button type="button" onClick={() => addSkill(skillMatches[0] || skillSearch)} disabled={!skillSearch.trim() || skills.length >= 15}>Add skill</button>
                                </div>
                                <small>Suggestions include your branch first, followed by matching skills from other branches. You can also add a custom skill.</small>
                                <div className="interview-suggestions skill-suggestions" aria-label="Matching skills">
                                    {skillMatches.map(option => <button type="button" key={option} onClick={() => addSkill(option)}>+ {option}</button>)}
                                    {skillSearch.trim() && !ALL_SKILLS.some(item => item.toLowerCase() === skillSearch.trim().toLowerCase()) && !skills.some(item => item.toLowerCase() === skillSearch.trim().toLowerCase()) && <button type="button" onClick={() => addSkill(skillSearch)}>+ Add “{skillSearch.trim()}”</button>}
                                </div>
                                <div className="selected-interview-skills">
                                    {skills.map(skill => <span key={skill}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => removeSkill(skill)}>×</button></span>)}
                                </div>
                                <small>{skills.length}/15 skills selected</small>
                            </div>
                            <div className="form-row">
                                <div className="form-group"><label>Difficulty Level</label><select value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
                                <div className="form-group"><label>Number of Questions</label><select value={totalQuestions} onChange={event => setTotalQuestions(Number(event.target.value))}>{[3, 5, 10, 15, 20].map(count => <option key={count} value={count}>{count} Questions</option>)}</select></div>
                            </div>
                            <div className="interview-info">
                                <h3>Interview Overview</h3>
                                <p>Academic department: {getDepartmentDisplayName(department)}</p>
                                <p>Target role: {role || "Not selected"}</p>
                                <p>Skills selected: {skills.length}</p>
                                <p>Difficulty: {difficulty}</p>
                                <p>Total questions: {totalQuestions}</p>
                            </div>
                            <button className="start-interview-main" onClick={handleStartInterview} disabled={loading || !role.trim() || skills.length === 0}>{loading ? "Generating Your First Question..." : "Start Personalised AI Interview →"}</button>
                        </> : <button className="start-interview-main" onClick={() => navigate("/student-profile")}>Update My Branch →</button>}
                    </div>
                </main>
            </div>
        </>
    );
}
export default AIInterview;
