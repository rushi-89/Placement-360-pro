/**
 * Shared, deterministic interview scoring and voice-transcript pairing.
 * Camera/integrity signals are intentionally not inputs to either function.
 */

const clampScore = value => Math.max(0, Math.min(100, Number(value) || 0));

export function calculateInterviewScores({ correctness, understanding, completeness, communication }) {
    const dimensions = {
        correctness: clampScore(correctness),
        understanding: clampScore(understanding),
        completeness: clampScore(completeness),
        communication: clampScore(communication)
    };

    // Technical knowledge drives 90% of the result. Communication is a small,
    // separate signal and cannot overwhelm a technically correct answer.
    const technicalRaw =
        dimensions.correctness * 0.50 +
        dimensions.understanding * 0.25 +
        dimensions.completeness * 0.15;

    const technicalSkillsScore = Math.round(technicalRaw / 0.90);
    const score = Math.round(technicalRaw + dimensions.communication * 0.10);

    return { ...dimensions, technicalSkillsScore, communicationScore: dimensions.communication, score };
}

const QUESTION_START = /^(what|why|how|when|where|which|who|whom|whose|explain|describe|define|compare|contrast|demonstrate|illustrate|walk me through|tell me about|can you|could you|would you|suppose|imagine|design|implement|debug|write|calculate|discuss|outline|in what way)\b/i;
const NON_QUESTION_ACK = /^(thank you|thanks|okay|ok|great|good|alright|understood|got it|perfect|well done|that's right|that is right|let's move on|moving on|nice|right)\b/i;

export function pairInterviewTranscript(transcript = []) {
    const pairs = [];
    let pendingQuestion = "";

    for (const entry of Array.isArray(transcript) ? transcript : []) {
        const text = String(entry?.text || "").trim();
        if (!text) continue;

        if (entry.speaker === "interviewer") {
            // Do not let greetings, praise, transitions, or acknowledgements
            // become the next scored question.
            if (NON_QUESTION_ACK.test(text) || (!text.includes("?") && !QUESTION_START.test(text))) continue;
            pendingQuestion = pendingQuestion
                ? `${pendingQuestion} ${text}`
                : text;
        } else if (entry.speaker === "student" && pendingQuestion) {
            pairs.push({
                question: pendingQuestion.slice(0, 2000),
                answer: text.slice(0, 4000)
            });
            pendingQuestion = "";
        }
    }

    return pairs;
}
