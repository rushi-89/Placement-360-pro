import CareerRoadmap from "../models/CareerRoadmap.js";
import { getCareerIntelligence } from "./careerIntelligenceService.js";
import { scheduleStudentKnowledgeReindex } from "./knowledgeIndexingService.js";

const taskTemplates = {
    "JavaScript": ["Revise variables, functions, arrays and objects", "Practise asynchronous JavaScript and promises"],
    "React": ["Build reusable React components with props and state", "Practise hooks, forms and component lifecycle"],
    "Node.js": ["Build a small Node.js REST service", "Practise middleware, validation and error handling"],
    "Express.js": ["Create REST endpoints with Express", "Add request validation and centralized error handling"],
    "MongoDB": ["Practise MongoDB CRUD and schema design", "Build aggregation queries for a sample dataset"],
    "REST APIs": ["Design and document REST API endpoints", "Connect a frontend to an API and handle errors"],
    "Git": ["Practise branching, commits and resolving merge conflicts"],
    "HTML": ["Build accessible semantic page layouts"],
    "CSS": ["Create responsive layouts using Flexbox and Grid"],
    "Responsive Design": ["Make a page responsive across mobile and desktop"],
    "Accessibility": ["Audit a page for keyboard and screen-reader accessibility"],
    "Python": ["Practise Python collections, functions and modules", "Solve role-relevant Python problems"],
    "SQL": ["Practise joins, grouping and subqueries", "Design relational tables and write queries"],
    "OOP": ["Model a small application using object-oriented principles"],
    "Data Structures": ["Practise arrays, strings, stacks and queues"],
    "Testing": ["Write unit tests for core application functions"],
    "Excel": ["Practise formulas, lookups and pivot tables"],
    "Statistics": ["Revise descriptive statistics and probability"],
    "Power BI": ["Create a dashboard from a sample dataset"],
    "Data Visualization": ["Choose suitable charts and explain the insights"],
    "Pandas": ["Clean and analyse a dataset using Pandas"],
    "Machine Learning": ["Train and evaluate a basic supervised learning model"],
    "NumPy": ["Practise array operations and numerical transformations"],
    "Model Evaluation": ["Compare model metrics and explain evaluation trade-offs"],
    "Java": ["Practise Java collections, exceptions and core syntax"],
    "Spring Boot": ["Build a basic Spring Boot REST API"],
    "Linux": ["Practise shell commands, permissions and process management"],
    "Docker": ["Containerize a small application"],
    "CI/CD": ["Create a basic automated build and test pipeline"],
    "Cloud": ["Deploy a small application to a cloud platform"],
    "Networking": ["Revise HTTP, DNS and basic networking concepts"],
    "Scripting": ["Automate a repetitive development task with a script"]
};

const clean = value => String(value || "").trim();
const taskForSkill = (skill, index) => ({
    title: taskTemplates[skill]?.[0] || `Learn the fundamentals of ${skill}`,
    description: `Study the core concepts of ${skill}, take notes, and record what you can explain independently.`,
    skill,
    category: "learn",
    week: Math.floor(index / 2) + 1,
    estimatedMinutes: 90,
    priority: index < 3 ? "high" : "medium"
});

function createTasks(missingSkills, matchedSkills) {
    const tasks = missingSkills.map(taskForSkill);
    if (missingSkills.length) {
        tasks.push({
            title: "Build a project using your target-role skills",
            description: `Create a small portfolio project that demonstrates ${missingSkills.slice(0, 4).join(", ")}. Add a README and deployment or demo evidence.`,
            skill: missingSkills[0],
            category: "project",
            week: Math.max(2, Math.ceil(missingSkills.length / 2) + 1),
            estimatedMinutes: 360,
            priority: "high"
        });
    }
    tasks.push({
        title: "Review your progress and update your evidence",
        description: `Revisit completed work, add verifiable projects and skills to your profile, and review your target-role readiness. Skills currently matched: ${matchedSkills.slice(0, 8).join(", ") || "none recorded"}.`,
        skill: "",
        category: "review",
        week: Math.max(2, Math.ceil(missingSkills.length / 2) + 2),
        estimatedMinutes: 45,
        priority: "medium"
    });
    return tasks;
}

export async function getCareerPlan(studentId) {
    const roadmap = await CareerRoadmap.findOne({ studentId }).sort({ updatedAt: -1 }).lean();
    return roadmap ? serializeRoadmap(roadmap) : null;
}

export async function generateCareerPlan(studentId) {
    const intelligence = await getCareerIntelligence(studentId);
    const tasks = createTasks(intelligence.readiness.missingSkills || [], intelligence.readiness.matchedSkills || []);
    const roadmap = await CareerRoadmap.findOneAndUpdate(
        { studentId },
        {
            $set: {
                targetRole: intelligence.targetRole,
                tasks,
                generatedAt: new Date(),
                lastActivityAt: new Date()
            },
            $setOnInsert: { studentId, source: "career_intelligence" }
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    scheduleStudentKnowledgeReindex(studentId, "career_plan_generated");
    return serializeRoadmap(roadmap);
}

export async function updateCareerPlanTask(studentId, taskId, status) {
    if (!["pending", "in_progress", "completed"].includes(status)) {
        const error = new Error("Choose a valid task status.");
        error.status = 400;
        throw error;
    }
    const roadmap = await CareerRoadmap.findOne({ studentId });
    if (!roadmap) {
        const error = new Error("Generate your career roadmap before updating tasks.");
        error.status = 404;
        throw error;
    }
    const task = roadmap.tasks.id(taskId);
    if (!task) {
        const error = new Error("Career roadmap task not found.");
        error.status = 404;
        throw error;
    }
    task.status = status;
    task.completedAt = status === "completed" ? new Date() : null;
    roadmap.lastActivityAt = new Date();
    await roadmap.save();
    scheduleStudentKnowledgeReindex(studentId, "career_plan_updated");
    return serializeRoadmap(roadmap.toObject());
}

function serializeRoadmap(roadmap) {
    const tasks = (roadmap.tasks || []).map(task => ({ ...task, _id: String(task._id) }));
    const completed = tasks.filter(task => task.status === "completed").length;
    return {
        _id: String(roadmap._id),
        targetRole: roadmap.targetRole,
        generatedAt: roadmap.generatedAt,
        lastActivityAt: roadmap.lastActivityAt,
        tasks,
        progress: tasks.length ? Math.round(completed / tasks.length * 100) : 0,
        completedCount: completed,
        totalCount: tasks.length
    };
}
