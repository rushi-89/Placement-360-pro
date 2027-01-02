import test from "node:test";
import assert from "node:assert/strict";
import { calculateInterviewScores, pairInterviewTranscript } from "../utils/interviewScoring.js";

test("technical correctness dominates the overall score", () => {
    const result = calculateInterviewScores({
        correctness: 95,
        understanding: 90,
        completeness: 85,
        communication: 30
    });
    assert.equal(result.score, 86);
    assert.equal(result.technicalSkillsScore, 92);
    assert.equal(result.communicationScore, 30);
});

test("a weak communication score cannot overwhelm a technically correct answer", () => {
    const result = calculateInterviewScores({
        correctness: 100,
        understanding: 100,
        completeness: 100,
        communication: 0
    });
    assert.equal(result.score, 90);
    assert.equal(result.technicalSkillsScore, 100);
});

test("scores are clamped to the supported 0-100 range", () => {
    const result = calculateInterviewScores({
        correctness: 120,
        understanding: -10,
        completeness: 50,
        communication: 200
    });
    assert.equal(result.correctness, 100);
    assert.equal(result.understanding, 0);
    assert.equal(result.communication, 100);
});

test("voice transcript pairing ignores acknowledgements and pairs actual questions", () => {
    const pairs = pairInterviewTranscript([
        { speaker: "interviewer", text: "How does a REST API work?" },
        { speaker: "student", text: "It exposes resources over HTTP methods." },
        { speaker: "interviewer", text: "Great, thank you." },
        { speaker: "interviewer", text: "Can you explain the difference between GET and POST?" },
        { speaker: "student", text: "GET retrieves data and POST submits data." }
    ]);
    assert.equal(pairs.length, 2);
    assert.match(pairs[0].question, /REST API/);
    assert.match(pairs[1].question, /GET and POST/);
    assert.equal(pairs[1].answer, "GET retrieves data and POST submits data.");
});

test("unanswered questions and standalone interviewer acknowledgements are not scored", () => {
    const pairs = pairInterviewTranscript([
        { speaker: "interviewer", text: "Welcome to your interview." },
        { speaker: "interviewer", text: "Explain dependency injection." }
    ]);
    assert.deepEqual(pairs, []);
});

test("multiple transcript segments of a single question are combined before answer", () => {
    const pairs = pairInterviewTranscript([
        { speaker: "interviewer", text: "How would you design a cache?" },
        { speaker: "interviewer", text: "Explain how you would handle expiration." },
        { speaker: "student", text: "I would use a TTL and eviction policy." }
    ]);
    assert.equal(pairs.length, 1);
    assert.match(pairs[0].question, /expiration/);
});
