import mongoose from "mongoose";
import CareerKnowledgeChunk from "../models/CareerKnowledgeChunk.js";
import { embedCareerQuery, EMBEDDING_DIMENSIONS, EMBEDDING_MODEL } from "./embeddingService.js";

const VECTOR_INDEX_NAME = process.env.CAREER_KNOWLEDGE_VECTOR_INDEX || "career_knowledge_vector_index";
const DEFAULT_LIMIT = 5;

export async function retrieveStudentCareerKnowledge(studentId, query, limit = DEFAULT_LIMIT) {
    if (!mongoose.Types.ObjectId.isValid(String(studentId))) {
        const error = new Error("A valid student ID is required for career knowledge retrieval.");
        error.status = 400;
        throw error;
    }

    const normalizedQuery = String(query || "").trim();
    if (!normalizedQuery) return [];

    const queryVector = await embedCareerQuery(normalizedQuery);
    if (queryVector.length !== EMBEDDING_DIMENSIONS) {
        throw new Error("The query embedding dimensions do not match the career knowledge index.");
    }

    const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), 8);
    const results = await CareerKnowledgeChunk.aggregate([
        {
            $vectorSearch: {
                index: VECTOR_INDEX_NAME,
                path: "embedding",
                queryVector,
                numCandidates: Math.max(50, safeLimit * 10),
                limit: safeLimit,
                filter: {
                    studentId: new mongoose.Types.ObjectId(String(studentId))
                }
            }
        },
        {
            $project: {
                _id: 1,
                sourceType: 1,
                sourceId: 1,
                content: 1,
                metadata: 1,
                score: { $meta: "vectorSearchScore" }
            }
        }
    ]);

    return results.map(item => ({
        sourceType: item.sourceType,
        sourceId: item.sourceId,
        content: item.content,
        score: item.score
    }));
}

export { VECTOR_INDEX_NAME, EMBEDDING_MODEL };
