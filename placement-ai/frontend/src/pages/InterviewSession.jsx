
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import InterviewQuestion from "../components/interview/InterviewQuestion";
import TextAnswerInput from "../components/interview/TextAnswerInput";
import InterviewControls from "../components/interview/InterviewControls";

import { submitAnswer } from "../services/interviewService";

import "./InterviewSession.css";
import StudentSidebar from "../components/StudentSidebar";
import { InterviewQuestionSkeleton } from "../components/SkeletonLoader";

function InterviewSession() {
    const location = useLocation();
    const navigate = useNavigate();

    const {
        interviewId,
        role,
        department,
        totalQuestions,
        firstQuestion
    } = location.state || {};

    const [question, setQuestion] = useState(firstQuestion || null);
    const [questionNumber, setQuestionNumber] = useState(1);
    const [answer, setAnswer] = useState("");
    const [loading, setLoading] = useState(false);
    const [completed, setCompleted] = useState(false);
    const [evaluation, setEvaluation] = useState(null);
    const [error, setError] = useState("");

    const handleSubmit = async () => {
        if (!answer.trim()) {
            setError("Please enter your answer first.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            const data = await submitAnswer(interviewId, answer);

            setEvaluation(data.evaluation || null);

            if (data.completed) {
    navigate(`/interview-results/${interviewId}`);
    return;
}

            setQuestion(data.nextQuestion);
            setQuestionNumber((previous) => previous + 1);
            setAnswer("");

        } catch (error) {
            setError(error.message || "Unable to submit your answer.");
        } finally {
            setLoading(false);
        }
    };

    const handleEndInterview = () => {
        navigate("/dashboard");
    };

    if (!interviewId) {
        return (
            <><StudentSidebar /><div className="interview-session">
                <h2>Interview session not found.</h2>
                <button onClick={() => navigate("/ai-interview")}>
                    Start a New Interview
                </button>
            </div></> 
        );
    }

    if (completed) {
        return (
            <div className="interview-session">
                <div className="interview-completed">
                    <h1>Interview Completed!</h1>

                    <p>
                        Congratulations! You have completed your
                        {` ${role}`} mock interview.
                    </p>

                    {evaluation?.score !== undefined && (
                        <h2>
                            Last Answer Score: {evaluation.score}
                        </h2>
                    )}

                    {evaluation?.feedback && (
                        <p>{evaluation.feedback}</p>
                    )}
                </div>
            </div>
        );
    }

    return (
        <><StudentSidebar /><div className="interview-session">

            <header className="interview-header">
                <div>
                    <h1>AI Mock Interview</h1>
                    <p>{department ? `${department} · ` : ""}{role}</p>
                </div>

                <span>
                    Question {questionNumber} / {totalQuestions}
                </span>
            </header>

            <main className="interview-main">

                {loading ? <InterviewQuestionSkeleton /> : <InterviewQuestion
                    question={question}
                    questionNumber={questionNumber}
                    totalQuestions={totalQuestions}
                />}

                {evaluation && (
                    <div className="previous-evaluation">
                        <h3>Previous Answer Evaluation</h3>

                        {evaluation.score !== undefined && (
                            <p>Score: {evaluation.score}</p>
                        )}

                        {evaluation.feedback && (
                            <p>{evaluation.feedback}</p>
                        )}
                    </div>
                )}

                <TextAnswerInput
                    answer={answer}
                    setAnswer={setAnswer}
                    disabled={loading}
                />

                {error && (
                    <p className="interview-error">{error}</p>
                )}

                <InterviewControls
                    onSubmit={handleSubmit}
                    onEnd={handleEndInterview}
                    loading={loading}
                    disabled={!answer.trim()}
                />

            </main>
        </div></>
    );
}

export default InterviewSession;
