import mongoose from "mongoose";

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 8;

export function buildStudentCareerKnowledgePipeline(studentId, queryVector, limit = DEFAULT_LIMIT, indexName = "career_knowledge_vector_index") {
    if (!mongoose.Types.ObjectId.isValid(String(studentId))) {
        const error = new Error("A valid student ID is required for career knowledge retrieval.");
        error.status = 400;
        throw error;
    }

    if (!Array.isArray(queryVector) || queryVector.length !== 768) {
        throw new Error("The query embedding dimensions do not match the career knowledge index.");
    }

    const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);

    return [
        {
            $vectorSearch: {
                index: indexName,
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
    ];
}
