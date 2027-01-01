import { apiRequest } from "../services/api";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AIInterview.css";
import StudentSidebar from "../components/StudentSidebar";
import { InterviewSearchSkeleton, InterviewQuestionSkeleton } from "../components/SkeletonLoader";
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
    Textile: { roles: ["Textile Process Engineer", "Textile Quality Engineer", "Production Engineer", "Technical Textiles Engineer"], skills: ["Textile Fibres", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Chemical Processing", "Textile Testing", "Knitting", "Weaving", "Garment Technology", "Technical Textiles", "Textile Machinery"] },
    Production: {
        roles: ["Production Engineer", "Manufacturing Engineer", "Industrial Engineer", "Process Improvement Engineer", "Quality Engineer"],
        skills: [
            "Production Planning and Control",
            "Manufacturing Processes",
            "Lean Manufacturing",
            "Six Sigma",
            "Quality Control",
            "Industrial Engineering",
            "Work Study and Method Study",
            "Time and Motion Study",
            "Inventory Management",
            "Supply Chain Management",
            "Plant Layout and Material Handling",
            "Process Optimization",
            "Maintenance Planning",
            "Statistical Process Control",
            "CNC Machining"
        ]
    }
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
    const resumeSkills = Array.isArray(student.resumeSkills) ? student.resumeSkills : [];
    const profileSkills = Array.isArray(student.skills) ? student.skills : [];
    const [role, setRole] = useState("");
    // Suggestions are displayed separately; students must explicitly select every skill.
    const [skills, setSkills] = useState([]);
    const [roleSearch, setRoleSearch] = useState("");
    const [skillSearch, setSkillSearch] = useState("");
    const [roleMatches, setRoleMatches] = useState(() => ALL_ROLES.slice(0, 8));
    const [skillMatches, setSkillMatches] = useState(() => departmentOptions?.skills.slice(0, 10) || ALL_SKILLS.slice(0, 10));
    const [catalogLoading, setCatalogLoading] = useState(false);
    const [catalogError, setCatalogError] = useState("");
    const [difficulty, setDifficulty] = useState("");
    const [totalQuestions, setTotalQuestions] = useState("");
    const [interviewMode, setInterviewMode] = useState("");
    const [loading, setLoading] = useState(false);
    const [activeResume, setActiveResume] = useState(null);
    const [resumeCheckLoading, setResumeCheckLoading] = useState(true);
    const [useResumeContext, setUseResumeContext] = useState(false);

    useEffect(() => {
        let active = true;
        apiRequest("/students/me/resumes", { redirectOn401: false })
            .then(data => {
                if (!active) return;
                const resume = data.activeResume || null;
                setActiveResume(resume);
                setUseResumeContext(false);
            })
            .catch(() => {
                if (active) {
                    setActiveResume(null);
                    setUseResumeContext(false);
                }
            })
            .finally(() => { if (active) setResumeCheckLoading(false); });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const query = roleSearch.trim().toLowerCase();
        const localMatches = ALL_ROLES.filter(item => !query || item.toLowerCase().includes(query))
            .slice(0, 8).map(item => ({ id: `local-role-${item}`, label: item, code: null, source: "local" }));
        if (query.length < 2) { setRoleMatches(localMatches); setCatalogError(""); return; }
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                setCatalogLoading(true); setCatalogError("");
                const result = await apiRequest(`/career/roles?q=${encodeURIComponent(roleSearch.trim())}`, { signal: controller.signal });
                const remote = (result.results || []).filter(item => item?.label);
                const merged = [...remote, ...localMatches.filter(local =>
                    !remote.some(item => item.label.toLowerCase() === local.label.toLowerCase())
                )];
                setRoleMatches(merged.slice(0, 10));
            } catch (error) {
                if (error.name !== "AbortError") {
                    setRoleMatches(localMatches);
                    setCatalogError("ESCO search is temporarily unavailable. Showing built-in role suggestions instead.");
                }
            } finally { if (!controller.signal.aborted) setCatalogLoading(false); }
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [roleSearch]);

    useEffect(() => {
        const query = skillSearch.trim().toLowerCase();
        const localSource = departmentOptions
            ? [...departmentOptions.skills, ...ALL_SKILLS.filter(item => !departmentOptions.skills.includes(item))]
            : ALL_SKILLS;
        const localMatches = localSource.filter(item =>
            (!query || item.toLowerCase().includes(query)) &&
            !skills.some(skill => skill.toLowerCase() === item.toLowerCase())
        ).slice(0, 10).map(item => ({ id: `local-skill-${item}`, label: item, source: "local" }));
        if (query.length < 2) { setSkillMatches(localMatches); return; }
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await apiRequest(`/career/skills?q=${encodeURIComponent(skillSearch.trim())}`, { signal: controller.signal });
                const remote = (result.results || []).filter(item =>
                    item?.label && !skills.some(skill => skill.toLowerCase() === item.label.toLowerCase())
                );
                const merged = [...remote, ...localMatches.filter(local =>
                    !remote.some(item => item.label.toLowerCase() === local.label.toLowerCase())
                )];
                setSkillMatches(merged.slice(0, 12));
            } catch (error) {
                if (error.name !== "AbortError") {
                    setSkillMatches(localMatches);
                    setCatalogError("ESCO search is temporarily unavailable. Showing built-in skill suggestions instead.");
                }
            }
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [skillSearch, skills]);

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
        if (!role.trim() || skills.length === 0 || !difficulty || !totalQuestions || !interviewMode) {
            alert("Please select a target role, at least one skill, difficulty, question count, and interview experience.");
            return;
        }
        try {
            setLoading(true);
            if (!localStorage.getItem("token")) {
                alert("Please login first.");
                navigate("/login");
                return;
            }
            if (interviewMode === "voice") {
                const data = await apiRequest("/interviews/voice/start", {
                    method: "POST",
                    body: JSON.stringify({ role: role.trim(), skills, difficulty, totalQuestions: Number(totalQuestions), useResumeContext })
                });
                navigate("/voice-interview-session", { state: data });
                return;
            }
            const data = await apiRequest("/interviews/start", {
                method: "POST",
                body: JSON.stringify({ role: role.trim(), skills, difficulty, totalQuestions: Number(totalQuestions), useResumeContext })
            });
            navigate("/interview-session", {
                state: {
                    interviewId: data.interviewId,
                    role: data.role,
                    department: data.department,
                    totalQuestions: data.totalQuestions,
                    firstQuestion: data.question,
                    interviewMode: "text"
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
                    {loading && <div className="interview-form"><InterviewQuestionSkeleton /></div>}
                    <div className="interview-form" hidden={loading}>
                        <div className="department-interview-banner">
                            <span>YOUR DETECTED DEPARTMENT</span>
                            <strong>{department ? getDepartmentDisplayName(department) : "Branch not set"}</strong>
                            <p>This is read from your saved student profile and is included in the AI interview context. You can still practise skills from any engineering or technology domain.</p>
                        </div>
                        <section className="resume-interview-context">
                            {resumeCheckLoading ? <p>Checking your active analysed resume…</p> : activeResume ? <>
                                <label><input type="checkbox" checked={useResumeContext} onChange={event => setUseResumeContext(event.target.checked)} /> Use my active resume to personalise this interview</label>
                                <p>{activeResume.originalName || "Active resume"} · {activeResume.analysis?.projects?.length || 0} projects · {activeResume.analysis?.workExperience?.length || 0} experience entries. The interviewer can ask about these details and alternate with role-skill questions.</p>
                            </> : <p>No active analysed resume found. You can still practise the selected role and skills; upload a resume to enable resume-based questions.</p>}
                        </section>
                        {catalogError && <p className="career-catalog-error" role="status">{catalogError}</p>}
                        {department ? <>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-role-search">Target Job Role <span className="interview-required-mark">*</span></label>
                                <input id="interview-role-search" type="text" value={roleSearch} placeholder="Search or type a role, e.g. Production Engineer" onChange={event => { setRoleSearch(event.target.value); setRole(event.target.value); }} />
                                {catalogLoading && <InterviewSearchSkeleton />}
                                {roleMatches.length > 0 && !catalogLoading && <div className="interview-suggestions" aria-label="Matching job roles">
                                    {roleMatches.map(option => <button type="button" key={option.id || option.code || option.label} onClick={() => { setRole(option.label); setRoleSearch(option.label);  }}>{option.label}</button>)}
                                </div>}
                                <small>Choose a suggested role or type your own. Suggestions are not selected until you click one.</small>
                            </div>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-skill-search">Skills to Assess <span className="interview-required-mark">*</span></label>
                                <div className="interview-skill-entry">
                                    <input id="interview-skill-search" type="text" value={skillSearch} placeholder="Search a skill, e.g. production planning, Python, CAD..." onChange={event => setSkillSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSkill(skillMatches[0]?.label || skillSearch); } }} />
                                    <button type="button" onClick={() => addSkill(skillMatches[0]?.label || skillSearch)} disabled={!skillSearch.trim() || skills.length >= 15}>Add skill</button>
                                </div>
                                <small>Search or choose skills for this interview. Skills are never preselected; click a suggestion or add a custom skill to include it.</small>
                                {skillMatches.length > 0 && skillSearch.trim().length >= 2 && catalogLoading && <InterviewSearchSkeleton compact />}
                                <div className="interview-suggestions skill-suggestions" aria-label="Matching skills">
                                    {skillMatches.map(option => <button type="button" key={option.id || option.code || option.label} onClick={() => addSkill(option.label)}>+ {option.label}</button>)}
                                    {skillSearch.trim() && !skillMatches.some(item => item.label.toLowerCase() === skillSearch.trim().toLowerCase()) && !skills.some(item => item.toLowerCase() === skillSearch.trim().toLowerCase()) && <button type="button" onClick={() => addSkill(skillSearch)}>+ Add “{skillSearch.trim()}”</button>}
                                </div>
                                <div className="selected-interview-skills">
                                    {skills.map(skill => <span key={skill}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => removeSkill(skill)}>×</button></span>)}
                                </div>
                                {skills.length === 0 && <p className="interview-selection-hint">No skills selected yet. Choose at least one skill to continue.</p>}
                                <small>{skills.length}/15 skills selected</small>
                            </div>
                            <div className="form-row">
                                <div className="form-group"><label>Difficulty Level <span className="interview-required-mark">*</span></label><select value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="" disabled>Select difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
                                <div className="form-group"><label>Number of Questions <span className="interview-required-mark">*</span></label><select value={totalQuestions} onChange={event => setTotalQuestions(event.target.value ? Number(event.target.value) : "")}><option value="" disabled>Select question count</option>{[3, 5, 10, 15, 20].map(count => <option key={count} value={count}>{count} Questions</option>)}</select></div>
                            </div>
                            <div className="interview-mode-picker">
                                <h3>Interview experience <span className="interview-required-mark">*</span></h3>
                                <p className="interview-selection-hint">Choose how you want to practise. No interview mode is selected by default.</p>
                                <div className="interview-mode-options">
                                    <button type="button" className={interviewMode === "text" ? "active" : ""} onClick={() => setInterviewMode("text")}>
                                        <strong>Text interview</strong><span>Type answers as usual</span>
                                    </button>
                                    <button type="button" className={interviewMode === "voice" ? "active" : ""} onClick={() => setInterviewMode("voice")}>
                                        <strong>Voice interview · AI agent</strong><span>Live conversation with AI interviewer</span>
                                    </button>
                                </div>
                                {interviewMode === "voice" && <p className="voice-mode-note">Connects to your deployed VideoSDK AI interviewer. Your live transcript is used for scoring only; Placement-360 retains scores and feedback, not the conversation.</p>}
                            </div>
                            <div className="interview-info">
                                <h3>Interview Overview</h3>
                                <p>Academic department: {getDepartmentDisplayName(department)}</p>
                                <p>Target role: {role || "Not selected"}</p>
                                <p>Skills selected: {skills.length}</p>
                                <p>Difficulty: {difficulty}</p>
                                <p>Total questions: {totalQuestions}</p>
                            </div>
                            <p className="interview-setup-required-note">To start, choose a target role, add at least one skill, select a difficulty and question count, and choose text or voice.</p>
                            <p className="interview-privacy-note">Your answers are processed for assessment. Conversation transcripts are not retained; only scores and concise feedback are saved.</p>
                            <button className="start-interview-main" onClick={handleStartInterview} disabled={loading || resumeCheckLoading || !role.trim() || skills.length === 0 || !difficulty || !totalQuestions || !interviewMode}>Start Personalised AI Interview →</button>
                        </> : <button className="start-interview-main" onClick={() => navigate("/student-profile")}>Update My Branch →</button>}
                    </div>
                </main>
            </div>
        </>
    );
}
export default AIInterview;
