import { Type } from "@google/genai";
import { ai, GEMINI_MODEL } from "./config/gemini.js";
import { retryRequest } from "./config/retry.js";

// Define the structure of the response we expect from Gemini
const QuestionSchema = {
    type: Type.OBJECT,
    properties: {
        questions: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    topic: {
                        type: Type.STRING
                    },
                    difficulty: {
                        type: Type.STRING
                    },
                    question: {
                        type: Type.STRING
                    },
                    expectedConcepts: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.STRING
                        }
                    }
                },
                required: [
                    "topic",
                    "difficulty",
                    "question",
                    "expectedConcepts"
                ]
            }
        }
    },
    required: ["questions"]
};


export async function generateQuestions({
    role,
    department,
    skills,
    difficulty,
    numberOfQuestions
}) {
    const prompt = `
        You are an experienced technical interviewer specializing in the student's engineering discipline.
        Department: ${department || "Not specified"}
        Keep every question within this department's curriculum, tools, engineering methods and realistic industry applications. Do not drift into unrelated CSE/IT topics unless they are genuinely relevant to the selected department.

        Generate ${numberOfQuestions} interview questions
        for the following job role:

        Engineering Department: ${department || "Not specified"}
        Job Role: ${role}
        Skills: ${skills.join(", ")}
        Difficulty: ${difficulty}

        Requirements:
        1. Generate exactly ${numberOfQuestions} questions.
        2. Questions must be relevant to the selected skills.
        3. Avoid duplicate questions.
        4. Match the requested difficulty.
        5. Include important concepts expected in a good answer.
        6. Do not include answers to the questions.
    `;

    const response = await retryRequest(() => {
        return ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: QuestionSchema
            }
        });
    });

    if (!response || !response.text) {
        throw new Error("Gemini returned an empty response.");
    }

    return JSON.parse(response.text);
}

