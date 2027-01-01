import { useEffect, useState } from "react";
import { CalendarDays, MapPin, ExternalLink, ImagePlus, Plus, Pencil, Trash2 } from "lucide-react";
import { apiRequest } from "../services/api";
import { toSessionPhoto } from "../utils/sessionPhoto";
import { ContentSkeleton } from "./SkeletonLoader";
import "./TrainingSessions.css";

const EMPTY = { title: "", type: "training", date: "", time: "", location: "", message: "", photo: "" };

const todayKey = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const formatWhen = (date, time) => new Date(`${date}T${time}:00`).toLocaleString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
});
const bySchedule = (a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
const isLink = value => /^https?:\/\/\S+$/i.test(value);

// Shown on every dashboard. Only the placement office can add or change sessions.
export default function TrainingSessions({ canManage = false }) {
    const [sessions, setSessions] = useState([]);
    const [completedSessions, setCompletedSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [form, setForm] = useState(null);
    const [editingId, setEditingId] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        Promise.all([
            apiRequest(`/trainings?from=${todayKey()}`),
            apiRequest(`/trainings?before=${todayKey()}`)
        ])
            .then(([upcoming, completed]) => {
                if (!active) return;
                setSessions(upcoming.sessions || []);
                setCompletedSessions(completed.sessions || []);
            })
            .catch(err => { if (active) setError(err.message || "Unable to load training sessions."); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const close = () => { setForm(null); setEditingId(""); };
    const field = name => ({ value: form[name], onChange: event => setForm(current => ({ ...current, [name]: event.target.value })) });

    const choosePhoto = async event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        try {
            const photo = await toSessionPhoto(file);
            setForm(current => current && { ...current, photo });
        } catch (err) {
            setError(err.message);
        }
    };

    const submit = async event => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const data = await apiRequest(editingId ? `/trainings/${editingId}` : "/trainings", {
                method: editingId ? "PUT" : "POST",
                body: JSON.stringify(form)
            });
            const saved = data.session;
            setSessions(current => (saved.date >= todayKey()
                ? [...current.filter(item => item._id !== saved._id), saved].sort(bySchedule)
                : current.filter(item => item._id !== saved._id)));
            setCompletedSessions(current => (saved.date < todayKey()
                ? [...current.filter(item => item._id !== saved._id), saved].sort((a, b) => bySchedule(b, a))
                : current.filter(item => item._id !== saved._id)));
            close();
        } catch (err) {
            setError(err.message || "Unable to save the session.");
        } finally {
            setSaving(false);
        }
    };

    const remove = async session => {
        if (!window.confirm(`Delete "${session.title}"? Students and faculty will no longer see it.`)) return;
        setError("");
        setSessions(current => current.filter(item => item._id !== session._id));
        setCompletedSessions(current => current.filter(item => item._id !== session._id));
        if (editingId === session._id) close();
        try {
            await apiRequest(`/trainings/${session._id}`, { method: "DELETE" });
        } catch (err) {
            if (session.date >= todayKey()) setSessions(current => [...current, session].sort(bySchedule));
            else setCompletedSessions(current => [...current, session].sort((a, b) => bySchedule(b, a)));
            setError(err.message || "Unable to delete the session.");
        }
    };

    const edit = session => {
        setEditingId(session._id);
        setForm(Object.fromEntries(Object.keys(EMPTY).map(key => [key, session[key] || EMPTY[key]])));
    };

    return (
        <section className="ts" id="training-sessions" aria-labelledby="ts-title">
            <div className="ts-head">
                <div>
                    <span>TRAINING &amp; WEBINARS</span>
                    <h2 id="ts-title">Upcoming training sessions</h2>
                </div>
                {canManage && !form && <button type="button" className="ts-primary" onClick={() => { setEditingId(""); setForm(EMPTY); }}><Plus size={16} /> Add session</button>}
            </div>
            {error && <p className="ts-error" role="alert">{error}</p>}

            {form && <form className="ts-form" onSubmit={submit}>
                <label className="ts-wide">Title<input required maxLength={140} placeholder="e.g. Aptitude preparation workshop" {...field("title")} /></label>
                <label>Type<select {...field("type")}><option value="training">Training session</option><option value="webinar">Webinar</option></select></label>
                <label>Date<input type="date" required min={todayKey()} {...field("date")} /></label>
                <label>Time<input type="time" required {...field("time")} /></label>
                <label className="ts-wide">Venue or meeting link<input maxLength={500} placeholder="Seminar Hall 2, or https://..." {...field("location")} /></label>
                <label className="ts-wide">Message<textarea required rows={4} maxLength={2000} placeholder="What is it about, who should attend and what to bring" {...field("message")} /></label>
                <div className="ts-wide ts-photo-row">
                    <label className="ts-upload"><ImagePlus size={17} /> {form.photo ? "Change photo" : "Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /></label>
                    {form.photo && <><img src={form.photo} alt="Selected session" /><button type="button" className="ts-link" onClick={() => setForm(current => ({ ...current, photo: "" }))}>Remove photo</button></>}
                </div>
                <div className="ts-wide ts-actions">
                    <button type="submit" className="ts-primary" disabled={saving}>{editingId ? "Save changes" : "Publish session"}</button>
                    <button type="button" className="ts-secondary" onClick={close} disabled={saving}>Cancel</button>
                </div>
            </form>}

            {loading ? <ContentSkeleton /> : sessions.length === 0 ? (
                <div className="ts-empty"><CalendarDays size={26} /><b>No upcoming sessions</b><p>{canManage ? "Add a training session or webinar to announce it." : "New trainings and webinars will appear here."}</p></div>
            ) : (
                <div className="ts-list">
                    {sessions.map(session => <article className="ts-card" key={session._id}>
                        {session.photo ? (
                            <a className="ts-photo-link" href={session.photo} target="_blank" rel="noopener noreferrer" aria-label={`Open full image for ${session.title}`}>
                                <img src={session.photo} alt={`Open session poster: ${session.title}`} />
                            </a>
                        ) : <div className="ts-placeholder"><CalendarDays size={32} /></div>}
                        <div className="ts-body">
                            <span className={`ts-tag ${session.type}`}>{session.type === "webinar" ? "Webinar" : "Training"}</span>
                            <h3>{session.title}</h3>
                            <p className="ts-meta"><CalendarDays size={14} /> {formatWhen(session.date, session.time)}</p>
                            {session.location && !isLink(session.location) && <p className="ts-meta"><MapPin size={14} /> {session.location}</p>}
                            <p className="ts-message">{session.message}</p>
                            <div className="ts-actions">
                                {isLink(session.location) && <a className="ts-primary" href={session.location} target="_blank" rel="noopener noreferrer">Join link <ExternalLink size={14} /></a>}
                                {canManage && <>
                                    <button type="button" className="ts-secondary" onClick={() => edit(session)}><Pencil size={14} /> Edit</button>
                                    <button type="button" className="ts-secondary danger" onClick={() => remove(session)}><Trash2 size={14} /> Delete</button>
                                </>}
                            </div>
                        </div>
                    </article>)}
                </div>
            )}

            <section className="ts-completed" aria-labelledby="ts-completed-title">
                <div className="ts-completed-head">
                    <div>
                        <span>PAST ACTIVITIES</span>
                        <h2 id="ts-completed-title">Completed sessions</h2>
                        <p>Previously conducted training sessions and webinars.</p>
                    </div>
                    <span className="ts-completed-count">{completedSessions.length} completed</span>
                </div>
                {loading ? null : completedSessions.length === 0 ? (
                    <div className="ts-empty ts-completed-empty">
                        <CalendarDays size={26} />
                        <b>No completed sessions yet</b>
                        <p>Sessions will appear here automatically after their scheduled date.</p>
                    </div>
                ) : (
                    <div className="ts-list">
                        {completedSessions.map(session => (
                            <article className="ts-card ts-card-completed" key={session._id}>
                                {session.photo ? (
                                    <a className="ts-photo-link" href={session.photo} target="_blank" rel="noopener noreferrer" aria-label={`Open full image for ${session.title}`}>
                                        <img src={session.photo} alt={`Open session poster: ${session.title}`} />
                                    </a>
                                ) : <div className="ts-placeholder"><CalendarDays size={32} /></div>}
                                <div className="ts-body">
                                    <span className={`ts-tag ${session.type}`}>{session.type === "webinar" ? "Webinar" : "Training"}</span>
                                    <span className="ts-completed-badge">Completed</span>
                                    <h3>{session.title}</h3>
                                    <p className="ts-meta"><CalendarDays size={14} /> {formatWhen(session.date, session.time)}</p>
                                    {session.location && !isLink(session.location) && <p className="ts-meta"><MapPin size={14} /> {session.location}</p>}
                                    <p className="ts-message">{session.message}</p>
                                    <div className="ts-actions">
                                        {isLink(session.location) && <a className="ts-primary" href={session.location} target="_blank" rel="noopener noreferrer">Session link <ExternalLink size={14} /></a>}
                                        {canManage && <>
                                            <button type="button" className="ts-secondary" onClick={() => edit(session)}><Pencil size={14} /> Edit</button>
                                            <button type="button" className="ts-secondary danger" onClick={() => remove(session)}><Trash2 size={14} /> Delete</button>
                                        </>}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </section>
    );
}
