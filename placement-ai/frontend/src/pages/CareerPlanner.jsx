import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, CheckCircle2, Circle, Clock3, Flag, ListChecks, LoaderCircle, RefreshCw, Sparkles, Target } from "lucide-react";
import StudentSidebar from "../components/StudentSidebar";
import { apiRequest } from "../services/api";
import "./CareerPlanner.css";

const statusLabels = { pending: "To do", in_progress: "In progress", completed: "Completed" };
const nextStatus = { pending: "in_progress", in_progress: "completed", completed: "pending" };

export default function CareerPlanner() {
    const [roadmap, setRoadmap] = useState(null);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [updating, setUpdating] = useState("");
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const result = await apiRequest("/mentor/career-plan");
            setRoadmap(result.roadmap || null);
        } catch (err) {
            setError(err.message || "Unable to load your career plan.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const generate = async () => {
        setGenerating(true);
        setError("");
        try {
            const result = await apiRequest("/mentor/career-plan/generate", { method: "POST" });
            setRoadmap(result.roadmap);
        } catch (err) {
            setError(err.message || "Unable to generate your roadmap.");
        } finally {
            setGenerating(false);
        }
    };

    const updateTask = async task => {
        const status = nextStatus[task.status] || "in_progress";
        setUpdating(task._id);
        setError("");
        try {
            const result = await apiRequest(`/mentor/career-plan/tasks/${task._id}`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            setRoadmap(result.roadmap);
        } catch (err) {
            setError(err.message || "Unable to update this task.");
        } finally {
            setUpdating("");
        }
    };

    const weeks = useMemo(() => {
        const grouped = new Map();
        (roadmap?.tasks || []).forEach(task => {
            const key = task.week || 1;
            grouped.set(key, [...(grouped.get(key) || []), task]);
        });
        return [...grouped.entries()].sort((a, b) => a[0] - b[0]);
    }, [roadmap]);

    return <><StudentSidebar /><main className="cp-page"><div className="cp-wrap">
        <header className="cp-header">
            <div><span className="cp-eyebrow"><Sparkles size={14} /> YOUR PERSONAL PREPARATION PLAN</span><h1>Career Planner</h1><p>Turn your career goals and skill gaps into a practical learning plan you can follow and track.</p></div>
            <button className="cp-generate" onClick={generate} disabled={generating || loading}><RefreshCw size={16} className={generating ? "cp-spin" : ""} />{roadmap ? "Refresh roadmap" : "Generate my roadmap"}</button>
        </header>

        {error && <div className="cp-error" role="alert">{error}</div>}
        {loading ? <div className="cp-loading"><LoaderCircle className="cp-spin" /> Loading your career plan…</div> : !roadmap ? <section className="cp-empty-state">
            <div className="cp-empty-icon"><Target size={28} /></div><h2>Your career plan starts here</h2>
            <p>Generate a roadmap using your target role and skill gaps from Career Intelligence. You can then work through tasks and track your progress.</p>
            <button className="cp-generate" onClick={generate} disabled={generating}><Sparkles size={16} />{generating ? "Creating your plan…" : "Create personalized roadmap"}</button>
        </section> : <>
            <section className="cp-overview">
                <div className="cp-goal"><div className="cp-goal-icon"><Target size={20} /></div><div><span>YOUR TARGET ROLE</span><h2>{roadmap.targetRole}</h2><small>Generated {new Date(roadmap.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small></div></div>
                <div className="cp-progress"><div className="cp-progress-top"><span>Overall progress</span><strong>{roadmap.progress}%</strong></div><div className="cp-progress-track"><span style={{ width: `${roadmap.progress}%` }} /></div><small>{roadmap.completedCount} of {roadmap.totalCount} tasks completed</small></div>
                <div className="cp-stat"><ListChecks size={19} /><strong>{roadmap.totalCount}</strong><span>Total tasks</span></div>
                <div className="cp-stat"><CheckCircle2 size={19} /><strong>{roadmap.completedCount}</strong><span>Completed</span></div>
            </section>

            <section className="cp-plan-heading"><div><span>YOUR ACTION PLAN</span><h2>Work through your roadmap</h2><p>Update each task as you make progress. Completing a task records activity, not automatic proof of skill proficiency.</p></div><a href="/career-intelligence">View career intelligence →</a></section>
            <div className="cp-weeks">{weeks.map(([week, tasks]) => <section className="cp-week" key={week}>
                <div className="cp-week-title"><div><span>WEEK {week}</span><h3>{week === 1 ? "Build the foundations" : week === weeks.length ? "Apply and review" : "Learn and practise"}</h3></div><small>{tasks.filter(task => task.status === "completed").length}/{tasks.length} complete</small></div>
                <div className="cp-task-list">{tasks.map(task => <article className={`cp-task ${task.status}`} key={task._id}>
                    <button className="cp-task-check" title={`Mark as ${nextStatus[task.status]}`} onClick={() => updateTask(task)} disabled={updating === task._id}>{updating === task._id ? <LoaderCircle className="cp-spin" size={19} /> : task.status === "completed" ? <CheckCircle2 size={20} /> : task.status === "in_progress" ? <Clock3 size={20} /> : <Circle size={20} />}</button>
                    <div className="cp-task-main"><div className="cp-task-title"><h4>{task.title}</h4><span className={`cp-status ${task.status}`}>{statusLabels[task.status]}</span></div><p>{task.description}</p><div className="cp-task-meta">{task.skill && <span><BookOpen size={13} />{task.skill}</span>}<span><CalendarDays size={13} />Week {task.week}</span><span><Clock3 size={13} />{task.estimatedMinutes} min</span><span><Flag size={13} />{task.priority} priority</span></div></div>
                </article>)}</div>
            </section>)}</div>
            <p className="cp-hint">Select a task's status icon to move it from To do → In progress → Completed → To do.</p>
        </>}
    </div></main></>;
}
