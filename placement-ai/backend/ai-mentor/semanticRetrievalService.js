import CareerKnowledgeChunk from "../models/CareerKnowledgeChunk.js";
import { embedCareerQuery, EMBEDDING_MODEL } from "./embeddingService.js";
import { buildStudentCareerKnowledgePipeline } from "./careerKnowledgeSearchPipeline.js";

const VECTOR_INDEX_NAME = process.env.CAREER_KNOWLEDGE_VECTOR_INDEX || "career_knowledge_vector_index";
const DEFAULT_LIMIT = 5;

export async function retrieveStudentCareerKnowledge(studentId, query, limit = DEFAULT_LIMIT) {
    const normalizedQuery = String(query || "").trim();
    if (!normalizedQuery) return [];

    const queryVector = await embedCareerQuery(normalizedQuery);
    const pipeline = buildStudentCareerKnowledgePipeline(
        studentId,
        queryVector,
        limit,
        VECTOR_INDEX_NAME
    );
    const results = await CareerKnowledgeChunk.aggregate(pipeline);

    return results.map(item => ({
        sourceType: item.sourceType,
        sourceId: item.sourceId,
        content: item.content,
        score: item.score
    }));
}

export { VECTOR_INDEX_NAME, EMBEDDING_MODEL };
