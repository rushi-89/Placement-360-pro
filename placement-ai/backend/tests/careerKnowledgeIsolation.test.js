import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { buildStudentCareerKnowledgePipeline } from "../ai-mentor/careerKnowledgeSearchPipeline.js";

const STUDENT_A = "6b3764080207c5eca62179f5";
const STUDENT_B = "6b3764080207c5eca62179f6";
const queryVector = Array(768).fill(0.01);

test("vector search is always scoped to the requesting student's ObjectId", () => {
    const pipelineA = buildStudentCareerKnowledgePipeline(STUDENT_A, queryVector);
    const pipelineB = buildStudentCareerKnowledgePipeline(STUDENT_B, queryVector);

    const filterA = pipelineA[0].$vectorSearch.filter;
    const filterB = pipelineB[0].$vectorSearch.filter;

    assert.ok(filterA.studentId instanceof mongoose.Types.ObjectId);
    assert.ok(filterB.studentId instanceof mongoose.Types.ObjectId);
    assert.equal(String(filterA.studentId), STUDENT_A);
    assert.equal(String(filterB.studentId), STUDENT_B);
    assert.notEqual(String(filterA.studentId), String(filterB.studentId));
});

test("vector search does not accept an invalid student ID", () => {
    assert.throws(
        () => buildStudentCareerKnowledgePipeline("not-a-student-id", queryVector),
        error => error.status === 400 && /valid student ID/i.test(error.message)
    );
});

test("vector search rejects embeddings with the wrong dimensions", () => {
    assert.throws(
        () => buildStudentCareerKnowledgePipeline(STUDENT_A, [0.1, 0.2]),
        /dimensions do not match/
    );
});

test("vector search caps requested results at eight chunks", () => {
    const pipeline = buildStudentCareerKnowledgePipeline(STUDENT_A, queryVector, 100);
    assert.equal(pipeline[0].$vectorSearch.limit, 8);
});
