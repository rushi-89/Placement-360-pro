
import { generateQuestions } from "./questionGenerator.js";
import { evaluateAnswer } from "./answerEvaluator.js";
import { getResumeQuestionFocus } from "./utils/resumeInterviewContext.js";

// Start a new interview
export async function startInterview({
    role,
    department,
    skills,
    difficulty = "medium",
    totalQuestions = 5,
    resumeContext = null
}) {
    const result = await generateQuestions({
        role,
        department,
        skills,
        difficulty,
        numberOfQuestions: 1,
        resumeContext,
        questionFocus: getResumeQuestionFocus(resumeContext, 1)
    });

    return {
        role,
        department,
        skills,
        currentDifficulty: difficulty,
        currentQuestion: result.questions[0],
        history: [],
        totalQuestions,
        resumeContext,
        resumeBased: Boolean(resumeContext)
    };
}

// Evaluate answer and decide the next question
export async function submitAnswer(interview, studentAnswer) {

    const currentQuestion = interview.currentQuestion;

    // Step 1: Evaluate the student's answer
    const evaluation = await evaluateAnswer({
        question: currentQuestion.question,
        expectedConcepts: currentQuestion.expectedConcepts,
        department: interview.department,
        role: interview.role,
        resumeContext: interview.resumeContext,
        studentAnswer
    });
    if (interview.history.length + 1 >= interview.totalQuestions) {
    interview.history.push({
        question: currentQuestion,
        studentAnswer,
        evaluation
    });

    return {
        evaluation,
        nextQuestion: null,
        nextDifficulty: null,
        completed: true,
        interview
    };
}

    // Step 2: Decide next difficulty
    let nextDifficulty = interview.currentDifficulty;

    if (evaluation.score >= 80) {
        nextDifficulty = "hard";
    } else if (evaluation.score < 50) {
        nextDifficulty = "easy";
    } else {
        nextDifficulty = "medium";
    }

    // Step 3: Generate the next question
    const result = await generateQuestions({
        role: interview.role,
        department: interview.department,
        skills: interview.skills,
        difficulty: nextDifficulty,
        numberOfQuestions: 1,
        resumeContext: interview.resumeContext,
        questionFocus: getResumeQuestionFocus(interview.resumeContext, interview.history.length + 2)
    });

    const nextQuestion = result.questions[0];

    // Step 4: Save interview history
    interview.history.push({
        question: currentQuestion,
        studentAnswer,
        evaluation
    });

    interview.currentDifficulty = nextDifficulty;
    interview.currentQuestion = nextQuestion;

    return {
    evaluation,
    nextQuestion,
    nextDifficulty,
    completed: false,
    interview
};
}
