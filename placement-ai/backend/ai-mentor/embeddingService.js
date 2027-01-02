import crypto from "node:crypto";
import { ai } from "../config/gemini.js";
import CareerKnowledgeChunk from "../models/CareerKnowledgeChunk.js";
import Student from "../models/Student.js";
import Resume from "../models/Resume.js";
import Interview from "../models/Interview.js";
import CareerRoadmap from "../models/CareerRoadmap.js";

export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;
const MAX_CHUNK_CHARS = 1800;

const clean = (value, max = 500) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const unique = values => [...new Set(values.map(value => clean(value, 300)).filter(Boolean))];

function makeChunk(studentId, sourceType, sourceId, content, metadata = {}) {
    const normalized = clean(content, MAX_CHUNK_CHARS);
    if (normalized.length < 30) return null;
    const contentHash = crypto.createHash("sha256").update(`${sourceType}:${String(sourceId || "")}:${normalized}`).digest("hex");
    return { studentId, sourceType, sourceId: String(sourceId || ""), content: normalized, contentHash, metadata };
}

export async function buildStudentKnowledgeChunks(studentId) {
    const student = await Student.findOne({ _id: studentId, role: "student" })
        .select("name branch graduationYear targetRole skills manualSkills resumeSkills githubSkills githubIntegration activeResumeId")
        .lean();
    if (!student) {
        const error = new Error("Student profile not found.");
        error.status = 404;
        throw error;
    }

    const [resume, interviews, roadmap] = await Promise.all([
        Resume.findOne({ studentId, status: "analyzed", $or: [
            ...(student.activeResumeId ? [{ _id: student.activeResumeId }] : []),
            { isCurrent: true }
        ] }).select("_id analysis").sort({ isCurrent: -1, version: -1 }).lean(),
        Interview.find({ studentId, completed: true })
            .select("_id role skills averageScore technicalSkillsScore communicationScore history updatedAt")
            .sort({ updatedAt: -1 }).limit(8).lean(),
        CareerRoadmap.findOne({ studentId }).sort({ updatedAt: -1 }).lean()
    ]);

    const chunks = [];
    const profile = [
        `Target role: ${clean(student.targetRole, 120)}`,
        `Branch: ${clean(student.branch, 100)}`,
        `Graduation year: ${student.graduationYear || "not provided"}`,
        `Student-reported skills: ${unique([...(student.skills || []), ...(student.manualSkills || [])]).join(", ")}`,
        `Resume skills: ${unique(student.resumeSkills || []).join(", ")}`,
        `GitHub skills: ${unique(student.githubSkills || []).join(", ")}`
    ].filter(line => !line.endsWith(": ")).join(". ");
    const profileChunk = makeChunk(studentId, "student_profile", studentId, profile);
    if (profileChunk) chunks.push(profileChunk);

    if (resume?.analysis) {
        const analysis = resume.analysis;
        const skillGroups = analysis.skillGroups || {};
        const skills = unique([
            ...(skillGroups.technicalSkills || []), ...(skillGroups.programmingLanguages || []),
            ...(skillGroups.frameworksAndLibraries || []), ...(skillGroups.toolsAndPlatforms || [])
        ]);
        const projects = (analysis.projects || []).slice(0, 8).map(project =>
            `Project ${clean(project.name, 120)}: ${clean(project.description, 500)}. Technologies: ${unique(project.technologies || []).join(", ")}`
        );
        const content = [
            `Resume profile summary: ${clean(analysis.profileSummary, 700)}`,
            `Resume skills: ${skills.join(", ")}`,
            ...projects,
            `Strengths: ${unique(analysis.strengths || []).join(", ")}`,
            `Improvement areas: ${unique(analysis.improvementAreas || []).join(", ")}`
        ].filter(line => !line.endsWith(": ")).join(". ");
        const chunk = makeChunk(studentId, "resume_analysis", resume._id, content);
        if (chunk) chunks.push(chunk);
    }

    for (const repo of (student.githubIntegration?.repositories || []).slice(0, 12)) {
        const content = [
            `GitHub project: ${clean(repo.name, 120)}`,
            clean(repo.description, 500),
            `Primary language: ${clean(repo.primaryLanguage, 80)}`,
            `Topics: ${unique(repo.topics || []).join(", ")}`,
            `Analysis: ${clean(repo.analysis?.summary || repo.analysis?.projectSummary, 700)}`,
            `Skills demonstrated: ${unique(repo.analysis?.skills || repo.analysis?.identifiedSkills || []).join(", ")}`
        ].filter(Boolean).join(". ");
        const chunk = makeChunk(studentId, "github_project", repo.fullName || repo.name, content);
        if (chunk) chunks.push(chunk);
    }

    for (const interview of interviews) {
        const highlights = (interview.history || []).slice(0, 8).map(item =>
            `Assessed skill: ${clean(item.topic || item.evaluation?.assessedSkill, 80)}. Feedback: ${clean(item.evaluation?.feedback, 250)}. Missing concepts: ${unique(item.evaluation?.missingConcepts || []).join(", ")}`
        );
        const content = [
            `Completed interview for ${clean(interview.role, 100)}. Skills: ${unique(interview.skills || []).join(", ")}.`,
            `Average score: ${interview.averageScore ?? "not recorded"}; technical score: ${interview.technicalSkillsScore ?? "not recorded"}; communication score: ${interview.communicationScore ?? "not recorded"}.`,
            ...highlights
        ].join(" ");
        const chunk = makeChunk(studentId, "interview_summary", interview._id, content);
        if (chunk) chunks.push(chunk);
    }

    if (roadmap) {
        const tasks = (roadmap.tasks || []).slice(0, 30).map(task =>
            `${clean(task.title, 160)} [${task.status}] skill: ${clean(task.skill, 100)}`
        );
        const content = `Career roadmap for ${clean(roadmap.targetRole, 120)}. Tasks: ${tasks.join("; ")}`;
        const chunk = makeChunk(studentId, "career_plan", roadmap._id, content);
        if (chunk) chunks.push(chunk);
    }

    return chunks;
}

async function embedText(content, taskType) {
    const response = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: content,
        config: { taskType, outputDimensionality: EMBEDDING_DIMENSIONS }
    });
    const values = response?.embeddings?.[0]?.values || response?.embedding?.values;
    if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(`Gemini returned an invalid embedding vector (expected ${EMBEDDING_DIMENSIONS} dimensions).`);
    }
    return values;
}

export async function indexStudentKnowledge(studentId) {
    if (!process.env.GEMINI_API_KEY) {
        const error = new Error("GEMINI_API_KEY is not configured.");
        error.status = 503;
        throw error;
    }

    const chunks = await buildStudentKnowledgeChunks(studentId);
    const activeHashes = chunks.map(chunk => chunk.contentHash);
    const existingChunks = activeHashes.length
        ? await CareerKnowledgeChunk.find({ studentId, contentHash: { $in: activeHashes } })
            .select("contentHash embeddingModel embeddingDimensions")
            .lean()
        : [];
    const existingByHash = new Map(existingChunks.map(chunk => [chunk.contentHash, chunk]));
    const preparedChunks = [];

    // Reuse valid embeddings for unchanged content to avoid unnecessary Gemini
    // calls. Generate every missing/changed embedding before reconciling storage.
    for (const chunk of chunks) {
        const existing = existingByHash.get(chunk.contentHash);
        if (
            existing?.embeddingModel === EMBEDDING_MODEL &&
            existing?.embeddingDimensions === EMBEDDING_DIMENSIONS
        ) {
            continue;
        }

        const embedding = await embedText(chunk.content, "RETRIEVAL_DOCUMENT");
        preparedChunks.push({
            ...chunk,
            embedding,
            embeddingModel: EMBEDDING_MODEL,
            embeddingDimensions: EMBEDDING_DIMENSIONS,
            embeddedAt: new Date()
        });
    }

    if (preparedChunks.length) {
        await CareerKnowledgeChunk.bulkWrite(
            preparedChunks.map(chunk => ({
                updateOne: {
                    filter: { studentId, contentHash: chunk.contentHash },
                    update: { $set: chunk },
                    upsert: true
                }
            })),
            { ordered: true }
        );
    }

    // Remove chunks for deleted/changed sources only after all missing embeddings
    // have been generated and saved successfully.
    const staleQuery = activeHashes.length
        ? { studentId, contentHash: { $nin: activeHashes } }
        : { studentId };
    const cleanup = await CareerKnowledgeChunk.deleteMany(staleQuery);

    return {
        indexed: chunks.length,
        embedded: preparedChunks.length,
        removed: cleanup.deletedCount || 0,
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS
    };
}

export async function embedCareerQuery(query) {
    const normalized = clean(query, 2000);
    if (!normalized) throw new Error("A search query is required.");
    return embedText(normalized, "RETRIEVAL_QUERY");
}
