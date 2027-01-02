import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Brain, Calculator, ChartColumn, Clock3, ExternalLink, History, RefreshCw, Trophy } from "lucide-react";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./AptitudePreparation.css";

const TESTS = [
    { id: "random", title: "Random Aptitude Test", subtitle: "A mix of quantitative aptitude questions", url: "https://www.indiabix.com/online-test/aptitude-test/random", icon: Brain },
    ...Array.from({ length: 10 }, (_, index) => ({
        id: String(index + 1),
        title: `Aptitude Test ${index + 1}`,
        subtitle: "Timed multiple-choice aptitude assessment",
        url: `https://www.indiabix.com/online-test/aptitude-test/${index + 1}`,
        icon: Calculator
    }))
];

const CATEGORIES = [
    { title: "Quantitative Aptitude", description: "Arithmetic, percentages, time and work, profit and loss.", icon: Calculator, url: "https://www.indiabix.com/aptitude/questions-and-answers/" },
    { title: "Data Interpretation", description: "Tables, charts and data-based questions.", icon: ChartColumn, url: "https://www.indiabix.com/data-interpretation/questions-and-answers/" },
    { title: "Logical Reasoning", description: "Series, arrangements and logical problems.", icon: Brain, url: "https://www.indiabix.com/logical-reasoning/questions-and-answers/" },
    { title: "Verbal Ability", description: "Grammar, vocabulary and comprehension.", icon: BookOpen, url: "https://www.indiabix.com/verbal-ability/questions-and-answers/" }
];

const formatDate = value => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function AptitudePreparation() {
    const [attempts, setAttempts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busyTest, setBusyTest] = useState("");
    const [resultDrafts, setResultDrafts] = useState({});
    const [savingResult, setSavingResult] = useState("");
    const [notice, setNotice] = useState("");

    const loadAttempts = useCallback(async () => {
        setError("");
        try {
            const data = await apiRequest("/external-aptitude/attempts");
            setAttempts(data.attempts || []);
        } catch (err) {
            setError(err.message || "Unable to load your aptitude history.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadAttempts(); }, [loadAttempts]);

    const startTest = async test => {
        setBusyTest(test.id);
        setError("");
        setNotice("");
        // Open synchronously so the browser does not block the new tab after the API request.
        const testWindow = window.open(test.url, "_blank");
        if (testWindow) testWindow.opener = null;
        try {
            const data = await apiRequest("/external-aptitude/launch", {
                method: "POST",
                body: JSON.stringify({ testId: test.id })
            });
            setNotice(testWindow
                ? "Your test launch has been recorded. Return here after completing the test to submit your score."
                : "Your test launch has been recorded, but your browser blocked the new tab. Allow pop-ups or use the direct link below.");
            await loadAttempts();
        } catch (err) {
            if (testWindow) testWindow.close();
            setError(err.message || "Unable to start this test.");
        } finally {
            setBusyTest("");
        }
    };

    const submitResult = async attempt => {
        const draft = resultDrafts[attempt._id] || {};
        setSavingResult(attempt._id);
        setError("");
        setNotice("");
        try {
            await apiRequest(`/external-aptitude/attempts/${attempt._id}/result`, {
                method: "PATCH",
                body: JSON.stringify({ score: draft.score, totalMarks: draft.totalMarks || 20 })
            });
            setNotice("Your score has been saved as self-reported and unverified.");
            setResultDrafts(current => {
                const next = { ...current };
                delete next[attempt._id];
                return next;
            });
            await loadAttempts();
        } catch (err) {
            setError(err.message || "Unable to save your result.");
        } finally {
            setSavingResult("");
        }
    };

    const completed = attempts.filter(attempt => attempt.verificationStatus === "self_reported");
    const average = completed.length
        ? Math.round(completed.reduce((sum, attempt) => sum + (attempt.percentage || 0), 0) / completed.length)
        : 0;

    return (
        <div className="aptitude-layout">
            <StudentSidebar />
            <main className="aptitude-main">
                <div className="aptitude-container">
                    <header className="aptitude-hero">
                        <div>
                            <span className="aptitude-eyebrow">PLACEMENT PREPARATION</span>
                            <h1>Aptitude Preparation</h1>
                            <p>Practise with IndiaBIX tests and keep a record of your preparation progress.</p>
                        </div>
                        <div className="aptitude-hero-icon"><Brain size={34} /></div>
                    </header>

                    <section className="aptitude-stats" aria-label="Aptitude practice summary">
                        <article><span>Tests launched</span><strong>{attempts.length}</strong><small>External IndiaBIX attempts</small></article>
                        <article><span>Results submitted</span><strong>{completed.length}</strong><small>Self-reported results</small></article>
                        <article><span>Average reported score</span><strong>{completed.length ? `${average}%` : "—"}</strong><small>Based on submitted scores</small></article>
                    </section>

                    {error && <div className="aptitude-alert error" role="alert">{error}</div>}
                    {notice && <div className="aptitude-alert success" role="status">{notice}</div>}

                    <section className="aptitude-section">
                        <div className="aptitude-section-heading">
                            <div><span className="aptitude-eyebrow">TIMED PRACTICE</span><h2>IndiaBIX Online Aptitude Tests</h2></div>
                            <a href="https://www.indiabix.com/online-test/aptitude-test/" target="_blank" rel="noopener noreferrer">View all tests <ArrowUpRight size={15}/></a>
                        </div>
                        <div className="aptitude-test-grid">
                            {TESTS.map(test => {
                                const Icon = test.icon;
                                return <article className="aptitude-test-card" key={test.id}>
                                    <div className="aptitude-test-icon"><Icon size={21}/></div>
                                    <span className="aptitude-provider">INDIABIX · EXTERNAL</span>
                                    <h3>{test.title}</h3>
                                    <p>{test.subtitle}</p>
                                    <div className="aptitude-test-meta"><span><BookOpen size={14}/>20 questions</span><span><Clock3 size={14}/>30 minutes</span></div>
                                    <button type="button" onClick={() => startTest(test)} disabled={busyTest === test.id}>
                                        {busyTest === test.id ? "Starting..." : "Start test"} <ExternalLink size={15}/>
                                    </button>
                                    <a className="aptitude-direct-link" href={test.url} target="_blank" rel="noopener noreferrer">Open directly on IndiaBIX</a>
                                </article>;
                            })}
                        </div>
                    </section>

                    <section className="aptitude-section">
                        <div className="aptitude-section-heading">
                            <div><span className="aptitude-eyebrow">TOPIC-WISE PRACTICE</span><h2>Explore aptitude topics</h2></div>
                        </div>
                        <div className="aptitude-category-grid">
                            {CATEGORIES.map(category => {
                                const Icon = category.icon;
                                return <a className="aptitude-category-card" href={category.url} target="_blank" rel="noopener noreferrer" key={category.title}>
                                    <Icon size={22}/><div><h3>{category.title}</h3><p>{category.description}</p></div><ArrowUpRight size={17}/>
                                </a>;
                            })}
                        </div>
                    </section>

                    <section className="aptitude-section aptitude-history-section">
                        <div className="aptitude-section-heading">
                            <div><span className="aptitude-eyebrow">YOUR ACTIVITY</span><h2><History size={21}/> Test history</h2></div>
                            <button className="aptitude-refresh" type="button" onClick={loadAttempts}><RefreshCw size={15}/> Refresh</button>
                        </div>
                        {loading ? <div className="aptitude-empty">Loading your test history...</div> :
                            attempts.length === 0 ? <div className="aptitude-empty"><Trophy size={25}/><strong>No tests attempted yet</strong><span>Start an IndiaBIX test above. Your attempts will appear here.</span></div> :
                            <div className="aptitude-history-list">
                                {attempts.map(attempt => <article className="aptitude-history-card" key={attempt._id}>
                                    <div className="aptitude-history-top">
                                        <div><h3>{attempt.testName}</h3><span>Started {formatDate(attempt.launchedAt)}</span></div>
                                        <span className={attempt.verificationStatus === "self_reported" ? "aptitude-status reported" : "aptitude-status pending"}>
                                            {attempt.verificationStatus === "self_reported" ? "Self-reported · Unverified" : "Awaiting result"}
                                        </span>
                                    </div>
                                    {attempt.verificationStatus === "self_reported" ? <div className="aptitude-result-summary">
                                        <strong>{attempt.reportedScore}/{attempt.totalMarks}</strong><span>{attempt.percentage}% reported score</span><small>Submitted {formatDate(attempt.completedAt)}</small>
                                    </div> : <div className="aptitude-result-form">
                                        <p>After completing the test on IndiaBIX, enter the score shown on its result page.</p>
                                        <label>Obtained marks<input type="number" min="0" max="20" step="1" value={resultDrafts[attempt._id]?.score ?? ""} onChange={event => setResultDrafts(current => ({ ...current, [attempt._id]: { ...current[attempt._id], score: event.target.value, totalMarks: 20 } }))} placeholder="e.g. 16"/></label>
                                        <span>out of 20</span>
                                        <button type="button" onClick={() => submitResult(attempt)} disabled={savingResult === attempt._id || resultDrafts[attempt._id]?.score === undefined || resultDrafts[attempt._id]?.score === ""}>
                                            {savingResult === attempt._id ? "Saving..." : "Save result"}
                                        </button>
                                    </div>}
                                </article>)}
                            </div>}
                    </section>
                    <footer className="aptitude-disclaimer">IndiaBIX is an external website. Placement360 records test launches and scores entered by students; scores are not verified by IndiaBIX or Placement360.</footer>
                </div>
            </main>
        </div>
    );
}
