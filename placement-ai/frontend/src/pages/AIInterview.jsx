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
                            <section className="project-defence-opt-in interview-type-picker"><h3>Choose interview type</h3><div className="interview-mode-options">
                                <button type="button" className={interviewType === "normal_interview" ? "active" : ""} onClick={() => setInterviewType("normal_interview")}><strong>Normal Interview</strong><span>Questions based on your selected role and skills</span></button>
                                <button type="button" className={interviewType === "project_defence" ? "active" : ""} onClick={() => { setInterviewType("project_defence"); setInterviewMode("voice"); setUseResumeContext(false); }}><strong>AI Project Defence</strong><span>Questions based on your project link and description</span></button>
                            </div></section>
                            {!projectDefenceEnabled && <>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-role-search">Target Job Role <span className="interview-required-mark">*</span></label>
                                <input id="interview-role-search" type="text" value={roleSearch} placeholder="Search or type a role, e.g. Production Engineer" onChange={event => { setRoleSearch(event.target.value); setRole(""); setSelectedRoleCode(""); setRoleSkillSuggestions([]); setSkills([]); setSkillSearch(""); }} />
                                {catalogLoading && <InterviewSearchSkeleton />}
                                {roleMatches.length > 0 && !catalogLoading && <>
                                    <small className="interview-suggestion-context">Suggested job roles for {getDepartmentDisplayName(department)} and matching catalogue results</small>
                                    <div className="interview-suggestions" aria-label={`Job roles suggested for ${getDepartmentDisplayName(department)}`}>
                                        {roleMatches.map(option => <button type="button" key={option.id || option.code || option.label} onClick={() => selectRole(option)}>{option.label}</button>)}
                                    </div>
                                </>}
                                {roleSearch.trim().length >= 2 && !catalogLoading && !roleMatches.some(option => option.label?.trim().toLowerCase() === roleSearch.trim().toLowerCase()) && (
                                    <div className="interview-custom-role-option">
                                        <div>
                                            <strong>Can't find your job role?</strong>
                                            <span>Use “{roleSearch.trim()}” as a custom interview role.</span>
                                        </div>
                                        <button type="button" onClick={selectCustomRole}>Use custom role</button>
                                    </div>
                                )}
                                <small>Choose a suggested role for your branch, or select Use custom role for a title not listed.</small>
                            </div>
                            <div className="form-group interview-search-group">
                                <label htmlFor="interview-skill-search">Skills to Assess <span className="interview-required-mark">*</span></label>
                                <div className="interview-skill-entry">
                                    <input id="interview-skill-search" type="text" value={skillSearch} placeholder="Search a skill, e.g. production planning, Python, CAD..." onChange={event => setSkillSearch(event.target.value)} disabled={!role.trim()} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSkill(skillMatches[0]?.label || skillSearch); } }} />
                                    <button type="button" onClick={() => addSkill(skillMatches[0]?.label || skillSearch)} disabled={!role.trim() || !skillSearch.trim()}>Add skill</button>
                                </div>
                                <small>{role ? `Suggested skills for ${role}. Select only the skills you want to assess.` : "Choose a target job role first to see relevant skill suggestions."} Skills are never preselected.</small>
                                {skillMatches.length > 0 && skillSearch.trim().length >= 2 && catalogLoading && <InterviewSearchSkeleton compact />}
                                {role.trim() && roleSkillSuggestions.length > 0 && <small className="interview-suggestion-context">Recommended skills for {role}</small>}
                                <div className="interview-suggestions skill-suggestions" aria-label={`Skills suggested for ${role || "selected job role"}`}>
                                    {skillMatches.map(option => <button type="button" key={option.id || option.code || option.label} onClick={() => addSkill(option.label)}>+ {option.label}</button>)}
                                    {skillSearch.trim() && !skillMatches.some(item => item.label.toLowerCase() === skillSearch.trim().toLowerCase()) && !skills.some(item => item.toLowerCase() === skillSearch.trim().toLowerCase()) && <button type="button" onClick={() => addSkill(skillSearch)}>+ Add “{skillSearch.trim()}”</button>}
                                </div>
                                <div className="selected-interview-skills">
                                    {skills.map(skill => <span key={skill}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => removeSkill(skill)}>×</button></span>)}
                                </div>
                                {skills.length === 0 && <p className="interview-selection-hint">No skills selected yet. Choose as many relevant skills as you need.</p>}
                                <small>{skills.length} skills selected</small>
                            </div>
                            </>}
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
                                {interviewMode === "voice" && <p className="voice-mode-note">Connects to your deployed LiveKit AI interviewer. Your live transcript is used for scoring only; Placement-360 retains scores and feedback, not the conversation.</p>}
                            </div>
                            {projectDefenceEnabled && <section className="project-defence-opt-in"><h3>Project details</h3><>
                                    <div className="form-group">
                                        <label>Public project link</label>
                                        <input type="url" value={projectUrl} onChange={event => setProjectUrl(event.target.value)} placeholder="GitHub, GitLab, Hackster, GrabCAD, MATLAB, Autodesk…" />
                                        <small>For private projects or platforms that cannot be read automatically, add a short description below or upload/share accessible documentation in a future update.</small>
                                    </div>
                                    <div className="form-group">
                                        <label>Project description (optional fallback)</label>
                                        <textarea rows={4} value={projectDescription} onChange={event => setProjectDescription(event.target.value)} placeholder="What problem does it solve? What did you build? Tools, components, methods, your contribution and results…" />
                                    </div>
                                    <p>The system will fetch a brief from supported public project pages. It will not sign in to accounts or access private repositories.</p>
                            </section>}
                            {interviewMode === "voice" && <section className="integrity-opt-in">
                                <label className="integrity-opt-in-label">
                                    <input type="checkbox" checked={enableIntegrityMonitoring} onChange={event => setEnableIntegrityMonitoring(event.target.checked)} />
                                    <span><strong>Enable optional webcam integrity monitoring</strong><small>Uses your camera locally to detect face absence, multiple faces and prolonged head turns. No video is uploaded or recorded.</small></span>
                                </label>
                                <p>You can leave this disabled and complete the voice interview without camera access. Declining monitoring does not affect your interview score.</p>
                            </section>}
                            <div className="interview-info">
                                <h3>Interview Overview</h3>
                                <p>Academic department: {getDepartmentDisplayName(department)}</p>
                                <p>Target role: {role || "Not selected"}</p>
                                <p>Skills selected: {skills.length}</p>
                                <p>Difficulty: {difficulty}</p>
                                <p>Total questions: {totalQuestions}</p>
                            </div>
                            <p className="interview-setup-required-note">{projectDefenceEnabled ? "To start Project Defence, add your project link or description, choose difficulty and question count, and use voice interview." : "To start, choose a target role, add at least one skill, select a difficulty and question count, and choose text or voice."}</p>
                            <p className="interview-privacy-note">Your answers are processed for assessment. Conversation transcripts are not retained; only scores and concise feedback are saved.</p>
                            <button className="start-interview-main" onClick={handleStartInterview} disabled={loading || resumeCheckLoading || (!projectDefenceEnabled && (!role.trim() || skills.length === 0)) || (projectDefenceEnabled && interviewMode !== "voice") || (projectDefenceEnabled && !projectUrl.trim() && !projectDescription.trim()) || !difficulty || !totalQuestions || !interviewMode}>{projectDefenceEnabled ? "Start AI Project Defence →" : "Start Personalised AI Interview →"}</button>
                        </> : <button className="start-interview-main" onClick={() => navigate("/student-profile")}>Update My Branch →</button>}
                    </div>
                </main>
            </div>
        </>
    );
}
export default AIInterview;
