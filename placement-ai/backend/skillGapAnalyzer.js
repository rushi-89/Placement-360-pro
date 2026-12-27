import { retryRequest } from "./config/retry.js";
import { Type } from "@google/genai";
import { ai, GEMINI_MODEL } from "./config/gemini.js";

const SkillGapSchema = {
    type: Type.OBJECT,
    properties: {
        overallSummary: { type: Type.STRING },
        strongAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
        weakAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendations: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    topic: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    action: { type: Type.STRING }
                },
                required: ["topic", "priority", "reason", "action"]
            }
        }
    },
    required: ["overallSummary", "strongAreas", "weakAreas", "recommendations"]
};

const asTextList = value => Array.isArray(value)
    ? value.map(item => String(item || "").trim()).filter(Boolean)
    : typeof value === "string" && value.trim() ? [value.trim()] : [];

function buildFallbackSkillAnalysis(history) {
    const scores = history.map(item => Number(item?.evaluation?.score)).filter(Number.isFinite);
    const averageScore = scores.length
        ? scores.reduce((total, score) => total + score, 0) / scores.length
        : 0;
    const strongAreas = [];
    const weakAreas = [];
    const topicStats = new Map();

    history.forEach(item => {
        const evaluation = item?.evaluation || {};
        const score = Number(evaluation.score);
        const topic = String(item?.topic || evaluation.assessedSkill || "General").trim();
        const missing = asTextList(evaluation.missingConcepts);

        if (Number.isFinite(score) && score >= 75) strongAreas.push(topic);
        if (Number.isFinite(score) && score < 65) weakAreas.push(...(missing.length ? missing : [topic]));

        const labels = missing.length ? missing : [topic];
        labels.forEach(label => {
            const current = topicStats.get(label) || { total: 0, count: 0 };
            if (Number.isFinite(score)) {
                current.total += score;
                current.count += 1;
            }
            topicStats.set(label, current);
        });
    });

    const uniqueStrong = [...new Set(strongAreas)].slice(0, 6);
    let uniqueWeak = [...new Set(weakAreas)].slice(0, 6);
    if (!uniqueWeak.length) {
        uniqueWeak = [...topicStats.entries()]
            .sort((a, b) => (a[1].total / (a[1].count || 1)) - (b[1].total / (b[1].count || 1)))
            .slice(0, 4)
            .map(([topic]) => topic);
    }
    if (!uniqueWeak.length) uniqueWeak = ["Core concepts and role-specific practice"];

    const recommendations = uniqueWeak.map(topic => {
        const stat = topicStats.get(topic);
        const topicAverage = stat?.count ? stat.total / stat.count : averageScore;
        return {
            topic,
            priority: topicAverage < 45 ? "High" : topicAverage < 70 ? "Medium" : "Low",
            reason: `The score summary indicates that ${topic} needs more focused practice.`,
            action: `Review ${topic}, solve practical exercises, and explain your approach clearly.`
        };
    });

    return {
        overallSummary: `The average interview score was ${Math.round(averageScore)}/100 across ${scores.length} evaluated answers. This review uses score summaries only; conversation transcripts are not retained.`,
        strongAreas: uniqueStrong.length ? uniqueStrong : ["Interview participation and continued practice"],
        weakAreas: uniqueWeak,
        recommendations
    };
}

export async function analyzeSkillGaps(history, department = "") {
    if (!Array.isArray(history) || history.length === 0) {
        throw new Error("Interview score history is empty");
    }

    // Only derived assessment data is sent for analysis. No question text or candidate answer is included.
    const interviewData = history.map((item, index) => ({
        questionNumber: index + 1,
        skill: item?.topic || item?.evaluation?.assessedSkill || "General",
        overallScore: Number(item?.evaluation?.score) || 0,
        technicalSkillsScore: Number(item?.evaluation?.technicalSkillsScore) || 0,
        communicationScore: Number(item?.evaluation?.communicationScore) || 0,
        strengths: asTextList(item?.evaluation?.strengths),
        missingConcepts: asTextList(item?.evaluation?.missingConcepts),
        feedback: String(item?.evaluation?.feedback || "")
    }));

    const prompt = `
You are an experienced technical skill assessor for the ${department || "student"} engineering department.
Analyze this candidate's interview performance using only the structured score summaries below.
Do not infer facts that are not supported by the scores or feedback.

SCORE SUMMARIES:
${JSON.stringify(interviewData)}

Identify:
1. Strong skills supported by consistently high scores.
2. Skills and concepts needing improvement based on lower scores and missing concepts.
3. Practical, role-relevant recommendations with High, Medium or Low priority.
4. A concise overall performance summary.

Do not ask for or recreate candidate answers. Keep the analysis concise and constructive.
`;

    try {
        const response = await retryRequest(() => ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: SkillGapSchema
            }
        }));
        const analysis = JSON.parse(response?.text || "{}");
        if (
            !analysis.overallSummary ||
            !Array.isArray(analysis.strongAreas) ||
            !Array.isArray(analysis.weakAreas) ||
            !Array.isArray(analysis.recommendations)
        ) throw new Error("AI returned an incomplete skill analysis.");

        return { ...analysis, isFallback: false };
    } catch (error) {
        console.error("Gemini skill analysis unavailable; using score-summary fallback:", error.message);
        return { ...buildFallbackSkillAnalysis(history), isFallback: true };
    }
}
