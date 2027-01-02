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
const CROSS_DOMAIN_ROLE_OPTIONS = [
    "AI Engineer", "Machine Learning Engineer", "Generative AI Engineer",
    "Data Scientist", "Data Analyst", "Software Engineer",
    "Frontend Developer", "Backend Developer", "Full Stack Developer",
    "Application Developer", "Cloud Engineer", "DevOps Engineer",
    "Cybersecurity Analyst", "Cybersecurity Engineer", "QA Automation Engineer",
    "Database Engineer", "Network Engineer", "Business Analyst",
    "Embedded Systems Engineer", "Firmware Engineer", "IoT Engineer",
    "VLSI Design Engineer", "Robotics Engineer", "Automation Engineer",
    "Simulation Engineer", "Mechanical Design Engineer", "Civil Site Engineer",
    "Electrical Design Engineer"
];
const ALL_ROLES = [...new Set([
    ...Object.values(DEPARTMENT_INTERVIEW_OPTIONS).flatMap(item => item.roles),
    ...CROSS_DOMAIN_ROLE_OPTIONS
])].sort();
const ALL_SKILLS = [...new Set(Object.values(DEPARTMENT_INTERVIEW_OPTIONS).flatMap(item => item.skills))].sort();

const ROLE_SKILL_SUGGESTIONS = {
    CSE: {
        "Software Engineer": ["Programming", "Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "Software Engineering", "Git", "REST APIs", "Software Testing"],
        "AI / ML Engineer": ["Python", "Data Structures", "Algorithms", "AI / Machine Learning", "Linear Algebra", "Statistics", "Data Science", "Deep Learning", "Neural Networks", "SQL"],
        "Data Engineer": ["Python", "SQL", "DBMS", "Data Structures", "Data Warehousing", "ETL Pipelines", "Big Data", "Cloud Computing", "Apache Spark", "Data Modelling"],
        "Cybersecurity Engineer": ["Computer Networks", "Operating Systems", "Cybersecurity", "Network Security", "Cryptography", "Web Security", "Linux", "Python", "Ethical Hacking", "Cloud Security"]
    },
    IT: {
        "Software Engineer": ["Programming", "Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "Software Engineering", "Git", "REST APIs", "Software Testing"],
        "Cloud Engineer": ["Cloud Computing", "Computer Networks", "Linux", "Operating Systems", "Python", "DevOps", "Docker", "Kubernetes", "Cloud Security", "CI/CD"],
        "Cybersecurity Analyst": ["Cybersecurity", "Computer Networks", "Operating Systems", "Network Security", "Linux", "Ethical Hacking", "Cryptography", "Security Monitoring", "Incident Response", "Web Security"],
        "Full Stack Developer": ["HTML", "CSS", "JavaScript", "React", "Node.js", "REST APIs", "DBMS", "MongoDB", "Git", "Web Technologies"]
    },
    ENTC: {
        "Embedded Systems Engineer": ["Embedded C", "Microcontrollers", "Microprocessors", "Digital Electronics", "Analog Electronics", "RTOS", "IoT", "PCB Design", "Communication Systems", "Signals and Systems"],
        "Electronics Engineer": ["Analog Electronics", "Digital Electronics", "Circuit Theory", "Microprocessors", "Microcontrollers", "Signals and Systems", "Communication Systems", "PCB Design", "VLSI", "Electronic Measurements"],
        "VLSI Design Engineer": ["VLSI", "Digital Electronics", "Analog Electronics", "CMOS Design", "Verilog", "VHDL", "FPGA", "Semiconductor Devices", "Static Timing Analysis", "Electronic Design Automation"],
        "Telecom Engineer": ["Communication Systems", "Signals and Systems", "Digital Electronics", "Computer Networks", "Wireless Communication", "5G", "RF Engineering", "Antenna Theory", "Optical Communication", "Network Protocols"]
    },
    Mechanical: {
        "Mechanical Design Engineer": ["Engineering Mechanics", "Strength of Materials", "Machine Design", "CAD / CAM", "Metrology", "Manufacturing Processes", "Thermodynamics", "Fluid Mechanics", "Finite Element Analysis", "Product Design"],
        "Production Engineer": ["Manufacturing Processes", "Production Planning and Control", "Quality Control", "Lean Manufacturing", "CNC Machining", "Work Study and Method Study", "Inventory Management", "Plant Layout and Material Handling", "Statistical Process Control", "Process Optimization"],
        "Automotive Engineer": ["Automotive Engineering", "Vehicle Dynamics", "Thermodynamics", "Fluid Mechanics", "Machine Design", "Electric Vehicles", "Automotive Electronics", "CAD / CAM", "Manufacturing Processes", "Automotive Safety"],
        "Robotics Engineer": ["Robotics", "Engineering Mechanics", "Control Systems", "Microcontrollers", "Embedded C", "Sensors and Transducers", "Programming", "Machine Design", "Automation", "PLC / SCADA"]
    },
    Electrical: {
        "Electrical Design Engineer": ["Circuit Theory", "Electrical Machines", "Power Systems", "Power Electronics", "Electrical Measurements", "Protection Systems", "Control Systems", "Renewable Energy", "Electrical CAD", "PLC / SCADA"],
        "Power Systems Engineer": ["Power Systems", "Electrical Machines", "Power Electronics", "Protection Systems", "Smart Grid", "Renewable Energy", "Electrical Measurements", "High Voltage Engineering", "Power System Analysis", "Electric Vehicles"],
        "Control Systems Engineer": ["Control Systems", "Circuit Theory", "Electrical Measurements", "Power Electronics", "PLC / SCADA", "Sensors and Transducers", "Signal Processing", "Industrial Automation", "MATLAB", "Embedded Systems"],
        "EV Systems Engineer": ["Electric Vehicles", "Power Electronics", "Electrical Machines", "Battery Management Systems", "Control Systems", "Power Systems", "Embedded Systems", "Renewable Energy", "Energy Storage", "Vehicle Dynamics"]
    },
    Civil: {
        "Civil Site Engineer": ["Construction Management", "Surveying", "Concrete Technology", "Structural Analysis", "RCC Design", "Geotechnical Engineering", "Estimation and Costing", "Site Safety", "AutoCAD", "Project Planning"],
        "Structural Engineer": ["Structural Analysis", "RCC Design", "Steel Structures", "Strength of Materials", "Geotechnical Engineering", "Concrete Technology", "Earthquake Engineering", "Finite Element Analysis", "AutoCAD", "Structural Design"],
        "Transportation Engineer": ["Transportation Engineering", "Surveying", "Structural Analysis", "Geotechnical Engineering", "Highway Engineering", "Traffic Engineering", "Pavement Design", "Urban Planning", "GIS", "Infrastructure Planning"],
        "Construction Engineer": ["Construction Management", "Project Planning", "Surveying", "Concrete Technology", "Structural Analysis", "Estimation and Costing", "Geotechnical Engineering", "Quality Control", "Contract Management", "Site Safety"]
    },
    Chemical: {
        "Process Engineer": ["Chemical Process Calculations", "Mass Transfer", "Heat Transfer", "Fluid Mechanics", "Chemical Reaction Engineering", "Process Control", "Thermodynamics", "Process Equipment", "Plant Design", "Process Safety"],
        "Chemical Plant Engineer": ["Process Equipment", "Plant Design", "Process Safety", "Mass Transfer", "Heat Transfer", "Fluid Mechanics", "Chemical Reaction Engineering", "Process Control", "Thermodynamics", "Plant Operations"],
        "Quality Engineer": ["Quality Control", "Statistical Process Control", "Process Safety", "Chemical Process Calculations", "Process Control", "Analytical Chemistry", "Quality Assurance", "Industrial Standards", "Root Cause Analysis", "Process Optimization"],
        "Production Engineer": ["Chemical Process Calculations", "Process Equipment", "Plant Operations", "Mass Transfer", "Heat Transfer", "Process Control", "Quality Control", "Process Safety", "Production Planning", "Process Optimization"]
    },
    Instrumentation: {
        "Instrumentation Engineer": ["Sensors and Transducers", "Measurement Systems", "Control Systems", "Industrial Instrumentation", "PLC", "SCADA", "Process Control", "Signal Conditioning", "Calibration", "Industrial Automation"],
        "Automation Engineer": ["Industrial Automation", "PLC", "SCADA", "Control Systems", "Sensors and Transducers", "Process Control", "Robotics", "Embedded Systems", "Instrumentation", "Industrial Networking"],
        "Control Systems Engineer": ["Control Systems", "Process Control", "Sensors and Transducers", "Signal Conditioning", "PLC", "SCADA", "Measurement Systems", "Industrial Automation", "MATLAB", "Calibration"],
        "Process Control Engineer": ["Process Control", "Control Systems", "Industrial Instrumentation", "PLC", "SCADA", "Sensors and Transducers", "Measurement Systems", "Signal Conditioning", "Industrial Automation", "Process Safety"]
    },
    Textile: {
        "Textile Process Engineer": ["Textile Fibres", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Chemical Processing", "Textile Testing", "Knitting", "Weaving", "Garment Technology", "Technical Textiles", "Textile Machinery"],
        "Textile Quality Engineer": ["Textile Testing", "Quality Control", "Textile Fibres", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Chemical Processing", "Statistical Process Control", "Quality Assurance", "Technical Textiles", "Textile Standards"],
        "Production Engineer": ["Production Planning and Control", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Machinery", "Quality Control", "Textile Testing", "Inventory Management", "Process Optimization", "Work Study and Method Study", "Supply Chain Management"],
        "Technical Textiles Engineer": ["Technical Textiles", "Textile Fibres", "Textile Testing", "Fabric Manufacturing", "Materials Science", "Textile Chemical Processing", "Product Development", "Quality Control", "Textile Machinery", "Sustainable Materials"]
    },
    Production: {
        "Production Engineer": ["Production Planning and Control", "Manufacturing Processes", "Lean Manufacturing", "Six Sigma", "Quality Control", "Industrial Engineering", "Work Study and Method Study", "Time and Motion Study", "Inventory Management", "Supply Chain Management"],
        "Manufacturing Engineer": ["Manufacturing Processes", "CNC Machining", "Lean Manufacturing", "Quality Control", "CAD / CAM", "Plant Layout and Material Handling", "Production Planning and Control", "Statistical Process Control", "Maintenance Planning", "Process Optimization"],
        "Industrial Engineer": ["Industrial Engineering", "Work Study and Method Study", "Time and Motion Study", "Lean Manufacturing", "Six Sigma", "Production Planning and Control", "Supply Chain Management", "Inventory Management", "Statistical Process Control", "Plant Layout and Material Handling"],
        "Process Improvement Engineer": ["Process Optimization", "Lean Manufacturing", "Six Sigma", "Quality Control", "Statistical Process Control", "Work Study and Method Study", "Time and Motion Study", "Industrial Engineering", "Manufacturing Processes", "Root Cause Analysis"],
        "Quality Engineer": ["Quality Control", "Quality Assurance", "Six Sigma", "Statistical Process Control", "Manufacturing Processes", "Root Cause Analysis", "Lean Manufacturing", "Industrial Standards", "Process Optimization", "Metrology"]
    }
};

const ROLE_KEYWORD_SKILLS = [
    {
        pattern: /\b(ai|artificial intelligence|machine learning|ml engineer|genai|generative ai|deep learning|data scientist|computer vision|nlp)\b/i,
        skills: ["Python", "Programming Fundamentals", "Data Structures", "Algorithms", "Linear Algebra", "Probability and Statistics", "Machine Learning", "Deep Learning", "Neural Networks", "Data Preprocessing", "Model Evaluation", "SQL", "TensorFlow", "PyTorch", "Natural Language Processing", "Computer Vision", "Generative AI", "Prompt Engineering", "LLM Applications", "MLOps"]
    },
    {
        pattern: /\b(software|developer|frontend|front.end|backend|back.end|full.stack|web|application)\b/i,
        skills: ["Programming", "Data Structures", "Algorithms", "Object-Oriented Programming", "DBMS", "SQL", "Operating Systems", "Computer Networks", "Git and GitHub", "HTML", "CSS", "JavaScript", "React", "Node.js", "REST APIs", "Testing", "Debugging", "Problem Solving", "Software Engineering"]
    },
    {
        pattern: /\b(data engineer|data analyst|analytics|business intelligence|database)\b/i,
        skills: ["SQL", "Python", "Excel", "Statistics", "Data Analysis", "Data Visualization", "Power BI", "Tableau", "DBMS", "Data Modelling", "ETL", "Data Warehousing", "Pandas", "NumPy", "Apache Spark", "Data Quality"]
    },
    {
        pattern: /\b(cloud|devops|site reliability|sre|platform engineer)\b/i,
        skills: ["Cloud Computing", "AWS", "Microsoft Azure", "Google Cloud", "Linux", "Networking", "Python", "Shell Scripting", "Docker", "Kubernetes", "CI/CD", "Git", "Infrastructure as Code", "Monitoring", "Security", "Terraform"]
    },
    {
        pattern: /\b(cyber|security|penetration|ethical hacking|information security)\b/i,
        skills: ["Cybersecurity", "Computer Networks", "Linux", "Operating Systems", "Network Security", "Web Security", "Cryptography", "Ethical Hacking", "Penetration Testing", "Vulnerability Assessment", "Security Monitoring", "Incident Response", "Python", "Cloud Security"]
    },
    {
        pattern: /\b(embedded|firmware|iot|internet of things)\b/i,
        skills: ["Embedded C", "C", "C++", "Microcontrollers", "Microprocessors", "Digital Electronics", "Computer Architecture", "RTOS", "Device Drivers", "Communication Protocols", "UART", "SPI", "I2C", "IoT", "PCB Design", "Python"]
    },
    {
        pattern: /\b(vlsi|semiconductor|chip design|asic|fpga)\b/i,
        skills: ["Digital Electronics", "Analog Electronics", "VLSI", "CMOS Design", "Verilog", "SystemVerilog", "VHDL", "FPGA", "ASIC Design", "Static Timing Analysis", "Semiconductor Devices", "Computer Architecture", "EDA Tools"]
    },
    {
        pattern: /\b(network|telecom|telecommunication|wireless|5g)\b/i,
        skills: ["Computer Networks", "Network Protocols", "TCP/IP", "Routing and Switching", "Wireless Communication", "5G", "Communication Systems", "Signals and Systems", "RF Engineering", "Network Security", "Linux", "Python"]
    },
    {
        pattern: /\b(robotics|automation|simulation|simulink|control systems|mechatronics)\b/i,
        skills: ["Engineering Mathematics", "Programming", "Python", "MATLAB", "Simulink", "Control Systems", "Robotics", "Sensors and Actuators", "Microcontrollers", "Embedded Systems", "CAD", "Simulation and Modelling", "PLC", "Industrial Automation"]
    },
    {
        pattern: /\b(simulation|simulink|cae|finite element|mechanical|automotive)\b/i,
        skills: ["Engineering Mechanics", "Engineering Mathematics", "MATLAB", "Simulink", "CAD", "CAE", "Finite Element Analysis", "ANSYS", "SolidWorks", "Thermodynamics", "Fluid Mechanics", "Machine Design", "Simulation and Modelling"]
    },
    {
        pattern: /\b(civil|structural|construction|site engineer|transportation)\b/i,
        skills: ["Structural Analysis", "RCC Design", "Steel Structures", "Geotechnical Engineering", "Surveying", "AutoCAD", "Revit", "STAAD.Pro", "Construction Management", "Estimation and Costing", "Concrete Technology", "Project Planning"]
    },
    {
        pattern: /\b(electrical|power systems|ev systems|power electronics)\b/i,
        skills: ["Circuit Theory", "Electrical Machines", "Power Systems", "Power Electronics", "Control Systems", "Electrical Measurements", "MATLAB", "Simulink", "Protection Systems", "Renewable Energy", "Electric Vehicles", "PLC"]
    },
    {
        pattern: /\b(chemical|process engineer|plant engineer)\b/i,
        skills: ["Chemical Process Calculations", "Mass Transfer", "Heat Transfer", "Fluid Mechanics", "Chemical Reaction Engineering", "Process Control", "Thermodynamics", "Process Equipment", "Plant Design", "Process Safety", "Quality Control"]
    }
];

const ROLE_ALIASES = {
    "ai engineer": "AI / ML Engineer",
    "artificial intelligence engineer": "AI / ML Engineer",
    "machine learning engineer": "AI / ML Engineer",
    "ml engineer": "AI / ML Engineer",
    "generative ai engineer": "AI / ML Engineer",
    "genai engineer": "AI / ML Engineer",
    "data scientist": "AI / ML Engineer",
    "simulation engineer": "Simulation Engineer",
    "siml engineer": "Simulation Engineer",
    "sim engineer": "Simulation Engineer"
};

const getLocalRoleSkills = (branch, targetRole) => {
    const normalizedRole = String(targetRole || "").trim().toLowerCase();
    const compactRole = normalizedRole.replace(/[^a-z0-9]+/g, " ").trim();
    const canonicalRole = ROLE_ALIASES[compactRole] || targetRole;
    const normalizeTitle = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    const canonicalTitle = normalizeTitle(canonicalRole);
    const branchRoles = ROLE_SKILL_SUGGESTIONS[branch] || {};

    const branchMatch = Object.keys(branchRoles).find(name => normalizeTitle(name) === canonicalTitle);
    if (branchMatch) return branchRoles[branchMatch];

    for (const roleProfiles of Object.values(ROLE_SKILL_SUGGESTIONS)) {
        const crossBranchMatch = Object.keys(roleProfiles).find(name => normalizeTitle(name) === canonicalTitle);
        if (crossBranchMatch) return roleProfiles[crossBranchMatch];
    }

    const keywordRole = String(canonicalRole || targetRole || "").toLowerCase();
    const keywordMatch = ROLE_KEYWORD_SKILLS.find(rule => rule.pattern.test(normalizedRole) || rule.pattern.test(keywordRole));
    if (keywordMatch) return keywordMatch.skills;

    // Unknown custom roles still receive useful starter competencies instead of an empty list.
    return [...new Set([
        ...(Object.values(branchRoles)[0] || []),
        "Problem Solving",
        "Engineering Mathematics",
        "Technical Communication",
        "Project Management",
        "Data Analysis",
        "Quality and Testing"
    ])];
};

function AIInterview() {
    const navigate = useNavigate();
    const student = useMemo(() => {
        try { return JSON.parse(localStorage.getItem("user") || "{}"); }
        catch { return {}; }
    }, []);
    const department = normalizeDepartment(student.branch);
    const departmentOptions = DEPARTMENT_INTERVIEW_OPTIONS[department];
    const [role, setRole] = useState("");
    // Suggestions are displayed separately; students must explicitly select every skill.
    const [skills, setSkills] = useState([]);
    const [roleSearch, setRoleSearch] = useState("");
    const [skillSearch, setSkillSearch] = useState("");
    const [roleMatches, setRoleMatches] = useState(() => (departmentOptions?.roles || ALL_ROLES).map(item => ({ id: `local-role-${item}`, label: item, code: null, source: "local" })));
    const [selectedRoleCode, setSelectedRoleCode] = useState("");
    const [roleSkillSuggestions, setRoleSkillSuggestions] = useState([]);
    const [skillMatches, setSkillMatches] = useState([]);
    const [catalogLoading, setCatalogLoading] = useState(false);
    const [catalogError, setCatalogError] = useState("");
    const [difficulty, setDifficulty] = useState("");
    const [totalQuestions, setTotalQuestions] = useState("");
    const [interviewMode, setInterviewMode] = useState("");
    const [enableIntegrityMonitoring, setEnableIntegrityMonitoring] = useState(false);
    const [interviewType, setInterviewType] = useState("normal_interview");
    const projectDefenceEnabled = interviewType === "project_defence";
    const [projectUrl, setProjectUrl] = useState("");
    const [projectDescription, setProjectDescription] = useState("");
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
        const branchRoles = departmentOptions?.roles || ALL_ROLES;
        // Keep the student's own branch first, but search all departments when they type.
        const searchableRoles = query.length >= 2
            ? [...new Set([...branchRoles, ...ALL_ROLES])]
            : branchRoles;
        const localMatches = searchableRoles
            .filter(item => !query || item.toLowerCase().includes(query))
            .slice(0, 20)
            .map(item => ({ id: `local-role-${item}`, label: item, code: null, source: "local" }));

        if (query.length < 2) {
            setRoleMatches(localMatches);
            setCatalogError("");
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                setCatalogLoading(true);
                setCatalogError("");
                const result = await apiRequest(`/career/roles?q=${encodeURIComponent(roleSearch.trim())}`, { signal: controller.signal });
                const remote = (result.results || []).filter(item => item?.label);
                const merged = [
                    ...localMatches,
                    ...remote.filter(item => !localMatches.some(local => local.label.toLowerCase() === item.label.toLowerCase()))
                ];
                setRoleMatches(merged.slice(0, 12));
            } catch (error) {
                if (error.name !== "AbortError") {
                    setRoleMatches(localMatches);
                    setCatalogError("ESCO catalogue is temporarily unavailable. Showing Placement-360 role suggestions across departments instead.");
                }
            } finally {
                if (!controller.signal.aborted) setCatalogLoading(false);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [roleSearch, department]);

    useEffect(() => {
        const query = skillSearch.trim().toLowerCase();
        if (!role.trim()) {
            setSkillMatches([]);
            return;
        }

        const localMatches = roleSkillSuggestions.filter(item =>
            (!query || item.toLowerCase().includes(query)) &&
            !skills.some(skill => skill.toLowerCase() === item.toLowerCase())
        ).map(item => ({ id: `local-skill-${item}`, label: item, source: "role" }));

        if (query.length < 2) {
            setSkillMatches(localMatches);
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await apiRequest(`/career/skills?q=${encodeURIComponent(skillSearch.trim())}`, { signal: controller.signal });
                const remote = (result.results || []).filter(item =>
                    item?.label && !skills.some(skill => skill.toLowerCase() === item.label.toLowerCase())
                );
                const merged = [
                    ...localMatches,
                    ...remote.filter(item => !localMatches.some(local => local.label.toLowerCase() === item.label.toLowerCase()))
                ];
                setSkillMatches(merged.slice(0, 12));
            } catch (error) {
                if (error.name !== "AbortError") {
                    setSkillMatches(localMatches);
                    setCatalogError("ESCO catalogue is temporarily unavailable. Showing built-in role-specific skill suggestions instead.");
                }
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [skillSearch, skills, roleSkillSuggestions, role]);

    useEffect(() => {
        let active = true;
        const localSuggestions = getLocalRoleSkills(department, role);

        setRoleSkillSuggestions(localSuggestions);
        setSkillSearch("");

        if (!role.trim() || !selectedRoleCode) return () => { active = false; };

        const loadRoleSkills = async () => {
            try {
                const result = await apiRequest(`/career/roles/${encodeURIComponent(selectedRoleCode)}/skills`);
                const remoteSkills = (result.skills || []).map(item => item.label).filter(Boolean);
                if (active && remoteSkills.length) {
                    setRoleSkillSuggestions([...new Set([...remoteSkills, ...localSuggestions])]);
                }
            } catch {
                // Branch-and-role suggestions remain available when the ESCO service is unavailable.
            }
        };

        loadRoleSkills();
        return () => { active = false; };
    }, [department, role, selectedRoleCode]);

    const selectRole = option => {
        setRole(option.label);
        setRoleSearch(option.label);
        setSelectedRoleCode(option.code || "");
        setSkills([]);
        setSkillSearch("");
    };

    const selectCustomRole = async () => {
        const customRole = roleSearch.trim();
        if (!customRole) return;

        const exactMatch = roleMatches.find(
            option => option.label?.trim().toLowerCase() === customRole.toLowerCase()
        );

        setRole(customRole);
        setRoleSearch(customRole);
        setSelectedRoleCode(exactMatch?.code || "");
        setSkills([]);
        setSkillSearch("");

        // Try resolving an ESCO occupation; custom titles remain usable without ESCO.
        if (!exactMatch?.code) {
            try {
                const result = await apiRequest(`/career/roles?q=${encodeURIComponent(customRole)}`);
                const matches = result.results || [];
                const normalizedCustom = customRole.toLowerCase().replace(/[^a-z0-9]/g, "");
                const match = matches.find(option =>
                    String(option.label || "").toLowerCase().replace(/[^a-z0-9]/g, "") === normalizedCustom
                ) || matches[0];
                if (match?.code) setSelectedRoleCode(match.code);
            } catch {
                // Cross-branch local suggestions and custom skill entry remain available.
            }
        }
    };

    const addSkill = value => {
        const skill = String(value || "").trim();
        if (!skill || skills.some(item => item.toLowerCase() === skill.toLowerCase())) return;
        setSkills(previous => [...previous, skill]);
        setSkillSearch("");
    };
    const removeSkill = skill => setSkills(previous => previous.filter(item => item !== skill));

    const handleStartInterview = async () => {
        if (!department) {
            alert("Your saved student profile does not have a supported branch. Please update your branch in My Profile.");
            return;
        }
        if ((!projectDefenceEnabled && (!role.trim() || skills.length === 0)) || !difficulty || !totalQuestions || !interviewMode) {
            alert(projectDefenceEnabled ? "Please select difficulty, question count, and voice interview." : "Please select a target role, at least one skill, difficulty, question count, and interview experience.");
            return;
        }
        if (projectDefenceEnabled && interviewMode !== "voice") {
            alert("Project Defence currently requires Voice interview mode.");
            return;
        }
        if (projectDefenceEnabled && !projectUrl.trim() && !projectDescription.trim()) {
            alert("Add a public project link or a short project description for Project Defence.");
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
                    body: JSON.stringify({ role: projectDefenceEnabled ? "Project Defence" : role.trim(), skills: projectDefenceEnabled ? [] : skills, difficulty, totalQuestions: Number(totalQuestions), useResumeContext: projectDefenceEnabled ? false : useResumeContext, enableIntegrityMonitoring, interviewType, projectDefenceEnabled, projectUrl: projectUrl.trim(), projectDescription: projectDescription.trim() })
                });
                navigate("/voice-interview-session", { state: { ...data, enableIntegrityMonitoring } });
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

    const departmentName = department ? getDepartmentDisplayName(department) : "Branch not set";
    const projectReady = Boolean(projectUrl.trim() || projectDescription.trim());
    const checklist = [
        ...(projectDefenceEnabled
            ? [{ label: "Project", value: projectReady ? "Added" : "", done: projectReady }]
            : [
                { label: "Role", value: role, done: Boolean(role.trim()) },
                { label: "Skills", value: skills.length ? `${skills.length} selected` : "", done: skills.length > 0 }
            ]),
        { label: "Difficulty", value: difficulty, done: Boolean(difficulty) },
        { label: "Questions", value: totalQuestions, done: Boolean(totalQuestions) },
        { label: "Mode", value: interviewMode, done: Boolean(interviewMode) && (!projectDefenceEnabled || interviewMode === "voice") }
    ];
    const ready = checklist.every(item => item.done);
    const typedRole = roleSearch.trim();
    const typedSkill = skillSearch.trim();
    const isListed = (list, value) => list.some(item => String(item.label || item).trim().toLowerCase() === value.toLowerCase());

    const choice = (active, onClick, title, hint, disabled = false) => (
        <button type="button" className={active ? "iv-choice active" : "iv-choice"} aria-pressed={active} onClick={onClick} disabled={disabled}>
            <strong>{title}</strong><span>{hint}</span>
        </button>
    );

    return (
        <>
            <StudentSidebar />
            <div className="ai-interview-page">
                <main className="iv-shell">
                    <header className="iv-top">
                        <div>
                            <h1>AI Mock Interview</h1>
                            <p>Set up your session in three quick steps.</p>
                        </div>
                        <span className="iv-badge">{departmentName}</span>
                    </header>

                    {!department ? (
                        <section className="iv-card iv-empty-branch">
                            <h2>Add your branch to continue</h2>
                            <p>Your profile does not have a supported branch yet.</p>
                            <button type="button" className="iv-primary" onClick={() => navigate("/student-profile")}>Update My Branch</button>
                        </section>
                    ) : <>
                        {loading && <InterviewQuestionSkeleton />}
                        <div className="iv-grid" hidden={loading}>
                            <div className="iv-steps">
                                <section className="iv-card">
                                    <h2><i>1</i>Interview type</h2>
                                    <div className="iv-choices">
                                        {choice(!projectDefenceEnabled, () => setInterviewType("normal_interview"), "Role interview", "Questions on your role and skills")}
                                        {choice(projectDefenceEnabled, () => { setInterviewType("project_defence"); setInterviewMode("voice"); setUseResumeContext(false); }, "Project defence", "Questions on your own project")}
                                    </div>
                                </section>

                                {projectDefenceEnabled ? (
                                    <section className="iv-card">
                                        <h2><i>2</i>Your project</h2>
                                        <div className="iv-field">
                                            <label htmlFor="iv-project-url">Public project link</label>
                                            <input id="iv-project-url" type="url" value={projectUrl} onChange={event => setProjectUrl(event.target.value)} placeholder="https://github.com/you/project" />
                                        </div>
                                        <div className="iv-field">
                                            <label htmlFor="iv-project-description">Short description</label>
                                            <textarea id="iv-project-description" rows={4} value={projectDescription} onChange={event => setProjectDescription(event.target.value)} placeholder="Problem, what you built, tools used, your contribution" />
                                            <small>Add either one. Private projects need a description.</small>
                                        </div>
                                    </section>
                                ) : (
                                    <section className="iv-card">
                                        <h2><i>2</i>Role and skills</h2>
                                        {catalogError && <p className="iv-warning" role="status">{catalogError}</p>}
                                        <div className="iv-field">
                                            <label htmlFor="interview-role-search">Target job role</label>
                                            <input id="interview-role-search" type="text" autoComplete="off" value={roleSearch} placeholder="Search or type a role" onChange={event => { setRoleSearch(event.target.value); setRole(""); setSelectedRoleCode(""); setRoleSkillSuggestions([]); setSkills([]); setSkillSearch(""); }} />
                                            {!role && catalogLoading && <InterviewSearchSkeleton />}
                                            {!role && !catalogLoading && (roleMatches.length > 0 || typedRole.length >= 2) && (
                                                <div className="iv-chips" aria-label="Suggested job roles">
                                                    {roleMatches.map(option => <button type="button" className="iv-chip" key={option.id || option.code || option.label} onClick={() => selectRole(option)}>{option.label}</button>)}
                                                    {typedRole.length >= 2 && !isListed(roleMatches, typedRole) && <button type="button" className="iv-chip custom" onClick={selectCustomRole}>Use “{typedRole}”</button>}
                                                </div>
                                            )}
                                        </div>
                                        <div className="iv-field">
                                            <label htmlFor="interview-skill-search">Skills to assess</label>
                                            <div className="iv-add">
                                                <input id="interview-skill-search" type="text" autoComplete="off" value={skillSearch} placeholder={role.trim() ? "Search or add a skill" : "Choose a role first"} onChange={event => setSkillSearch(event.target.value)} disabled={!role.trim()} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSkill(skillMatches[0]?.label || skillSearch); } }} />
                                                <button type="button" onClick={() => addSkill(skillMatches[0]?.label || skillSearch)} disabled={!role.trim() || !typedSkill}>Add</button>
                                            </div>
                                            {skills.length > 0 && (
                                                <div className="iv-chips">
                                                    {skills.map(skill => <button type="button" className="iv-chip selected" key={skill} aria-label={`Remove ${skill}`} onClick={() => removeSkill(skill)}>{skill}<b aria-hidden="true">×</b></button>)}
                                                </div>
                                            )}
                                            {role.trim() && (skillMatches.length > 0 || typedSkill) && (
                                                <div className="iv-chips scroll" aria-label={`Skills suggested for ${role}`}>
                                                    {skillMatches.map(option => <button type="button" className="iv-chip" key={option.id || option.code || option.label} onClick={() => addSkill(option.label)}>+ {option.label}</button>)}
                                                    {typedSkill && !isListed(skillMatches, typedSkill) && !isListed(skills, typedSkill) && <button type="button" className="iv-chip custom" onClick={() => addSkill(skillSearch)}>+ Add “{typedSkill}”</button>}
                                                </div>
                                            )}
                                        </div>
                                    </section>
                                )}

                                <section className="iv-card">
                                    <h2><i>3</i>Session settings</h2>
                                    <div className="iv-row">
                                        <div className="iv-field">
                                            <label htmlFor="iv-difficulty">Difficulty</label>
                                            <select id="iv-difficulty" value={difficulty} onChange={event => setDifficulty(event.target.value)}><option value="" disabled>Select</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
                                        </div>
                                        <div className="iv-field">
                                            <label htmlFor="iv-count">Questions</label>
                                            <select id="iv-count" value={totalQuestions} onChange={event => setTotalQuestions(event.target.value ? Number(event.target.value) : "")}><option value="" disabled>Select</option>{[3, 5, 10, 15, 20].map(count => <option key={count} value={count}>{count} questions</option>)}</select>
                                        </div>
                                    </div>
                                    <div className="iv-field">
                                        <label>Answer mode</label>
                                        <div className="iv-choices">
                                            {choice(interviewMode === "text", () => setInterviewMode("text"), "Text", "Type your answers", projectDefenceEnabled)}
                                            {choice(interviewMode === "voice", () => setInterviewMode("voice"), "Voice", "Talk with the AI interviewer")}
                                        </div>
                                    </div>
                                </section>
                            </div>

                            <aside className="iv-card iv-summary">
                                <h2>Your session</h2>
                                <ul className="iv-checklist">
                                    {checklist.map(item => <li key={item.label} className={item.done ? "done" : ""}><span>{item.label}</span><strong>{item.value || "Pending"}</strong></li>)}
                                </ul>
                                {!projectDefenceEnabled && (
                                    <label className="iv-toggle">
                                        <input type="checkbox" checked={useResumeContext} disabled={!activeResume} onChange={event => setUseResumeContext(event.target.checked)} />
                                        <span><strong>Use my resume</strong><small>{resumeCheckLoading ? "Checking…" : activeResume ? (activeResume.originalName || "Active resume") : "Upload a resume to enable"}</small></span>
                                    </label>
                                )}
                                {interviewMode === "voice" && (
                                    <label className="iv-toggle">
                                        <input type="checkbox" checked={enableIntegrityMonitoring} onChange={event => setEnableIntegrityMonitoring(event.target.checked)} />
                                        <span><strong>Webcam monitoring (optional)</strong><small>Checked on your device. No video is recorded or uploaded, and your score is unaffected if you skip it.</small></span>
                                    </label>
                                )}
                                <button type="button" className="iv-primary" onClick={handleStartInterview} disabled={loading || resumeCheckLoading || !ready || (projectDefenceEnabled && !projectReady)}>{projectDefenceEnabled ? "Start project defence" : "Start interview"}</button>
                                <p className="iv-note">Only scores and short feedback are saved, not your conversation.</p>
                            </aside>
                        </div>
                    </>}
                </main>
            </div>
        </>
    );
}
export default AIInterview;
