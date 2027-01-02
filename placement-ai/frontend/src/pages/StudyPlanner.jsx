import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, Plus, X } from "lucide-react";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import FocusTimer from "../components/planner/FocusTimer";
import { ContentSkeleton } from "../components/SkeletonLoader";
import "./StudyPlanner.css";

const API = "/students/me/planner";

const toKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const fromKey = key => new Date(`${key}T12:00:00`);
const addDays = (key, days) => { const date = fromKey(key); date.setDate(date.getDate() + days); return toKey(date); };
const weekOf = key => {
    const monday = addDays(key, -((fromKey(key).getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
};
const format = (key, options) => fromKey(key).toLocaleDateString("en-IN", options);
const hours = minutes => `${Math.round(minutes / 6) / 10} h`;
const byTime = (a, b) => Number(a.done) - Number(b.done) || (a.time || "99").localeCompare(b.time || "99");

const emptyForm = date => ({ title: "", subject: "", date, time: "", minutes: 60, priority: "medium" });

export default function StudyPlanner() {
    const today = toKey(new Date());
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(today);
    const [form, setForm] = useState(() => emptyForm(today));
    const [editingId, setEditingId] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (formOpen && dialog && !dialog.open) dialog.showModal();
        if (!formOpen && dialog?.open) dialog.close();
    }, [formOpen]);

    useEffect(() => {
        let active = true;
        apiRequest(API)
            .then(data => { if (active) setTasks(data.tasks || []); })
            .catch(err => { if (active) setError(err.message || "Unable to load your study plan."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const selectDay = key => setSelected(key);

    const closeForm = () => { setFormOpen(false); setEditingId(""); };
    const openNew = () => { setError(""); setEditingId(""); setForm(emptyForm(selected)); setFormOpen(true); };

    // Each change shows immediately and is undone only if the server rejects it.
    const patchTask = async (task, changes) => {
        setError("");
        setTasks(current => current.map(item => item._id === task._id ? { ...item, ...changes } : item));
        try {
            await apiRequest(`${API}/${task._id}`, { method: "PATCH", body: JSON.stringify(changes) });
        } catch (err) {
            setTasks(current => current.map(item => item._id === task._id ? task : item));
            setError(err.message || "Unable to update the task.");
        }
    };

    const removeTask = async task => {
        setError("");
        setTasks(current => current.filter(item => item._id !== task._id));
        if (editingId === task._id) closeForm();
        try {
            await apiRequest(`${API}/${task._id}`, { method: "DELETE" });
        } catch (err) {
            setTasks(current => [...current, task]);
            setError(err.message || "Unable to delete the task.");
        }
    };

    const submit = async event => {
        event.preventDefault();
        const values = { ...form, title: form.title.trim(), subject: form.subject.trim(), minutes: Number(form.minutes) };
        if (!values.title) return;
        setError("");
        const editing = tasks.find(item => item._id === editingId);
        setSelected(values.date);
        closeForm();
        if (editing) {
            await patchTask(editing, values);
            return;
        }
        const tempId = `new-${Date.now()}`;
        setTasks(current => [...current, { ...values, _id: tempId, done: false }]);
        try {
            const data = await apiRequest(API, { method: "POST", body: JSON.stringify(values) });
            setTasks(current => current.map(item => item._id === tempId ? data.task : item));
        } catch (err) {
            setTasks(current => current.filter(item => item._id !== tempId));
            setForm(values);
            setFormOpen(true);
            setError(err.message || "Unable to add the task.");
        }
    };

    const startEdit = task => {
        setEditingId(task._id);
        setForm({ title: task.title, subject: task.subject || "", date: task.date, time: task.time || "", minutes: task.minutes, priority: task.priority });
        setFormOpen(true);
    };

    const field = name => ({ value: form[name], onChange: event => setForm(current => ({ ...current, [name]: event.target.value })) });

    const week = weekOf(selected);
    const weekTasks = tasks.filter(task => task.date >= week[0] && task.date <= week[6]);
    const dayTasks = tasks.filter(task => task.date === selected).sort(byTime);
    const todayTasks = tasks.filter(task => task.date === today);
    const overdue = tasks.filter(task => !task.done && task.date < today).sort((a, b) => a.date.localeCompare(b.date));
    const weekDone = weekTasks.filter(task => task.done);
    const progress = weekTasks.length ? Math.round(weekDone.length / weekTasks.length * 100) : 0;
    const total = list => list.reduce((sum, task) => sum + task.minutes, 0);
    const subjects = Object.entries(weekTasks.reduce((map, task) => {
        const name = task.subject || "General";
        map[name] = (map[name] || 0) + task.minutes;
        return map;
    }, {})).sort((a, b) => b[1] - a[1]);

    const renderTask = (task, showDate) => (
        <li key={task._id} className={`pl-task ${task.priority}${task.done ? " done" : ""}`}>
            <button type="button" className="pl-check" aria-pressed={task.done} aria-label={`Mark ${task.title} ${task.done ? "not done" : "done"}`} onClick={() => patchTask(task, { done: !task.done })} disabled={task._id.startsWith("new-")}>{task.done && <Check size={14} />}</button>
            <div className="pl-task-copy">
                <strong>{task.title}</strong>
                <small>{[showDate && format(task.date, { day: "numeric", month: "short" }), task.time, task.subject, `${task.minutes} min`, `${task.priority} priority`].filter(Boolean).join(" · ")}</small>
            </div>
            {showDate && <button type="button" className="pl-move" onClick={() => patchTask(task, { date: today })}>Move to today</button>}
            <button type="button" className="pl-icon" aria-label={`Edit ${task.title}`} onClick={() => startEdit(task)} disabled={task._id.startsWith("new-")}><Pencil size={15} /></button>
            <button type="button" className="pl-icon" aria-label={`Delete ${task.title}`} onClick={() => removeTask(task)} disabled={task._id.startsWith("new-")}><Trash2 size={15} /></button>
        </li>
    );

    return (
        <><StudentSidebar /><main className="planner-page"><div className="pl-wrap">
            <header className="pl-header">
                <div>
                    <h1>Study Planner</h1>
                    <p>{format(today, { weekday: "long", day: "numeric", month: "long" })}</p>
                </div>
                <button type="button" className="pl-primary" onClick={openNew} disabled={loading}><Plus size={16} /> Add task</button>
            </header>
            {error && !formOpen && <p className="pl-error" role="alert">{error}</p>}
            {loading ? <ContentSkeleton /> : <>
                <dl className="pl-stats">
                    <div><dt>Today</dt><dd>{todayTasks.filter(task => task.done).length}/{todayTasks.length}</dd></div>
                    <div><dt>Week progress</dt><dd>{progress}%</dd></div>
                    <div><dt>Study time</dt><dd>{hours(total(weekDone))} <small>/ {hours(total(weekTasks))}</small></dd></div>
                    <div className={overdue.length ? "warn" : ""}><dt>Overdue</dt><dd>{overdue.length}</dd></div>
                </dl>

                <nav className="pl-week" aria-label="Choose a day">
                    <button type="button" className="pl-icon" aria-label="Previous week" onClick={() => selectDay(addDays(selected, -7))}><ChevronLeft size={18} /></button>
                    <div>
                        {week.map(key => {
                            const count = tasks.filter(task => task.date === key && !task.done).length;
                            return <button type="button" key={key} className={`${key === selected ? "active" : ""}${key === today ? " today" : ""}`} aria-pressed={key === selected} onClick={() => selectDay(key)}>
                                <span>{format(key, { weekday: "short" })}</span><b>{fromKey(key).getDate()}</b><small>{count || ""}</small>
                            </button>;
                        })}
                    </div>
                    <button type="button" className="pl-icon" aria-label="Next week" onClick={() => selectDay(addDays(selected, 7))}><ChevronRight size={18} /></button>
                </nav>

                <div className="pl-grid">
                    <div className="pl-column">
                        <section className="pl-card">
                            <div className="pl-card-head">
                                <h2>{selected === today ? "Today's plan" : format(selected, { weekday: "long", day: "numeric", month: "short" })}</h2>
                                {selected !== today && <button type="button" className="pl-move" onClick={() => selectDay(today)}>Go to today</button>}
                            </div>
                            {dayTasks.length ? <ul>{dayTasks.map(task => renderTask(task))}</ul>
                                : <div className="pl-empty"><p>Nothing planned for this day.</p><button type="button" className="pl-secondary" onClick={openNew}><Plus size={15} /> Add a task</button></div>}
                        </section>
                        {overdue.length > 0 && <section className="pl-card">
                            <h2>Overdue</h2>
                            <ul>{overdue.slice(0, 10).map(task => renderTask(task, true))}</ul>
                        </section>}
                    </div>

                    <div className="pl-column">
                        <FocusTimer />
                        {subjects.length > 0 && <section className="pl-card">
                            <h2>Subjects this week</h2>
                            {subjects.slice(0, 6).map(([name, minutes]) => <div className="pl-subject" key={name}>
                                <span>{name}</span><div className="pl-meter"><i style={{ width: `${minutes / subjects[0][1] * 100}%` }} /></div><b>{hours(minutes)}</b>
                            </div>)}
                        </section>}
                    </div>
                </div>
            </>}
            <dialog ref={dialogRef} className="pl-dialog" aria-labelledby="planner-form-title" onClose={closeForm}>
                <div className="pl-dialog-head">
                    <h2 id="planner-form-title">{editingId ? "Edit task" : "New study task"}</h2>
                    <button type="button" className="pl-icon" aria-label="Close" onClick={closeForm}><X size={16} /></button>
                </div>
                {error && <p className="pl-error" role="alert">{error}</p>}
                <form className="pl-form" onSubmit={submit}>
                    <label className="wide">Task<input required maxLength={120} placeholder="e.g. Practise SQL joins" {...field("title")} /></label>
                    <label className="wide">Subject<input maxLength={60} placeholder="e.g. DBMS" {...field("subject")} /></label>
                    <label>Date<input type="date" required {...field("date")} /></label>
                    <label>Start time<input type="time" {...field("time")} /></label>
                    <label>Minutes<input type="number" required min="5" max="600" step="5" {...field("minutes")} /></label>
                    <label>Priority<select {...field("priority")}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
                    <div className="pl-actions">
                        <button type="button" className="pl-secondary" onClick={closeForm}>Cancel</button>
                        <button type="submit" className="pl-primary">{editingId ? "Save task" : "Add task"}</button>
                    </div>
                </form>
            </dialog>
        </div></main></>
    );
}
