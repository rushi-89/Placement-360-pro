import { ai, GEMINI_MODEL } from "../config/gemini.js";
import { retryRequest } from "../config/retry.js";
import { buildStudentContext } from "./studentContextService.js";
import { buildMentorPrompt, MENTOR_SYSTEM_INSTRUCTION } from "./mentorPrompt.js";

const MAX_MESSAGE_LENGTH = 4000;

export async function generateMentorReply(studentId, rawMessage, conversationHistory = []) {
    const message = String(rawMessage || "").trim();
    if (!message) {
        const error = new Error("Enter a question for your AI Career Mentor.");
        error.status = 400;
        throw error;
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        const error = new Error("Your message is too long. Keep it under 4,000 characters.");
        error.status = 413;
        throw error;
    }
    if (!process.env.GEMINI_API_KEY) {
        const error = new Error("Gemini is not configured. Please contact the placement administrator.");
        error.status = 503;
        throw error;
    }

    const context = await buildStudentContext(studentId);
    const prompt = buildMentorPrompt({ message, context, conversationHistory });

    try {
        const response = await retryRequest(() => ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                systemInstruction: MENTOR_SYSTEM_INSTRUCTION,
                temperature: 0.4,
                maxOutputTokens: 1200
            }
        }));
        const reply = String(response?.text || "").trim();
        if (!reply) {
            const error = new Error("The AI mentor could not generate a response. Please try again.");
            error.status = 502;
            throw error;
        }
        return { reply, model: GEMINI_MODEL, contextCoverage: context.dataCoverage };
    } catch (error) {
        if (error.status) throw error;
        console.error("[CareerMentor] Gemini request failed:", error.message);
        const unavailable = new Error("The AI mentor is temporarily unavailable. Please try again shortly.");
        unavailable.status = 502;
        throw unavailable;
    }
}
