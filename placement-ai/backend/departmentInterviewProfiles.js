export const DEPARTMENT_INTERVIEW_PROFILES = {
    CSE: { roles: ["Software Engineer", "AI / ML Engineer", "Data Engineer", "Cybersecurity Engineer"], skills: ["Data Structures", "Algorithms", "DBMS", "Operating Systems", "Computer Networks", "Python", "Java", "C++", "AI / Machine Learning", "Web Development"] },
    IT: { roles: ["Software Engineer", "Cloud Engineer", "Cybersecurity Analyst", "Full Stack Developer"], skills: ["Programming", "DBMS", "Computer Networks", "Operating Systems", "Cloud Computing", "Cybersecurity", "Web Technologies", "Python", "Java", "DevOps"] },
    ENTC: { roles: ["Embedded Systems Engineer", "Electronics Engineer", "VLSI Design Engineer", "Telecom Engineer"], skills: ["Analog Electronics", "Digital Electronics", "Microprocessors", "Microcontrollers", "Embedded C", "VLSI", "Communication Systems", "Signals and Systems", "IoT", "PCB Design"] },
    MECHANICAL: { roles: ["Mechanical Design Engineer", "Production Engineer", "Automotive Engineer", "Robotics Engineer"], skills: ["Engineering Mechanics", "Strength of Materials", "Thermodynamics", "Fluid Mechanics", "Manufacturing Processes", "Machine Design", "CAD / CAM", "Robotics", "Metrology", "Heat Transfer"] },
    ELECTRICAL: { roles: ["Electrical Design Engineer", "Power Systems Engineer", "Control Systems Engineer", "EV Systems Engineer"], skills: ["Circuit Theory", "Electrical Machines", "Power Systems", "Power Electronics", "Control Systems", "Electrical Measurements", "Renewable Energy", "PLC / SCADA", "Electric Vehicles", "Protection Systems"] },
    CIVIL: { roles: ["Civil Site Engineer", "Structural Engineer", "Transportation Engineer", "Construction Engineer"], skills: ["Structural Analysis", "RCC Design", "Steel Structures", "Geotechnical Engineering", "Surveying", "Transportation Engineering", "Fluid Mechanics", "Construction Management", "Concrete Technology", "Environmental Engineering"] },
    CHEMICAL: { roles: ["Process Engineer", "Chemical Plant Engineer", "Quality Engineer", "Production Engineer"], skills: ["Chemical Process Calculations", "Mass Transfer", "Heat Transfer", "Fluid Mechanics", "Chemical Reaction Engineering", "Process Control", "Thermodynamics", "Process Equipment", "Plant Design", "Process Safety"] },
    INSTRUMENTATION: { roles: ["Instrumentation Engineer", "Automation Engineer", "Control Systems Engineer", "Process Control Engineer"], skills: ["Sensors and Transducers", "Measurement Systems", "Control Systems", "Industrial Instrumentation", "PLC", "SCADA", "Process Control", "Signal Conditioning", "Calibration", "Industrial Automation"] },
    TEXTILE: { roles: ["Textile Process Engineer", "Textile Quality Engineer", "Production Engineer", "Technical Textiles Engineer"], skills: ["Textile Fibres", "Yarn Manufacturing", "Fabric Manufacturing", "Textile Chemical Processing", "Textile Testing", "Knitting", "Weaving", "Garment Technology", "Technical Textiles"] },
    PRODUCTION: {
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
const key = value => String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
export function getDepartmentInterviewProfile(branch) {
    const normalized = key(branch);
    const aliases = { EXTC: "ENTC", ETC: "ENTC", ELECTRONICSANDTELECOMMUNICATION: "ENTC", MECHANICALENGINEERING: "MECHANICAL", ELECTRICALENGINEERING: "ELECTRICAL", CIVILENGINEERING: "CIVIL", CHEMICALENGINEERING: "CHEMICAL", INSTRUMENTATIONENGINEERING: "INSTRUMENTATION", TEXTILEENGINEERING: "TEXTILE", PROD: "PRODUCTION", PRODUCTIONENGINEERING: "PRODUCTION", INFORMATIONTECHNOLOGY: "IT", COMPUTERSCIENCE: "CSE", COMPUTERSCIENCEENGINEERING: "CSE" };
    const department = aliases[normalized] || normalized;
    const profile = DEPARTMENT_INTERVIEW_PROFILES[department];
    if (!profile) return null;
    return { department, ...profile };
}
