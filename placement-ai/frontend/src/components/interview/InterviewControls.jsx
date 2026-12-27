
function InterviewControls({
    onSubmit,
    onEnd,
    loading,
    disabled
}) {
    return (
        <div className="interview-controls">

            <button
                className="submit-answer-btn"
                onClick={onSubmit}
                disabled={loading || disabled}
            >
                Submit Answer
            </button>

            <button
                className="end-interview-btn"
                onClick={onEnd}
                disabled={loading}
            >
                End Interview
            </button>

        </div>
    );
}

export default InterviewControls;
