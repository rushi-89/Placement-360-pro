import { useEffect, useState } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

const MODES = { Focus: 25 * 60, Break: 5 * 60 };

export default function FocusTimer() {
    const [mode, setMode] = useState("Focus");
    const [left, setLeft] = useState(MODES.Focus);
    const [endsAt, setEndsAt] = useState(0);
    const running = endsAt > 0;

    // Counting from an end time stays accurate when the tab is in the background.
    useEffect(() => {
        if (!endsAt) return undefined;
        const timer = setInterval(() => {
            const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
            setLeft(remaining);
            if (!remaining) setEndsAt(0);
        }, 250);
        return () => clearInterval(timer);
    }, [endsAt]);

    const choose = next => { setMode(next); setLeft(MODES[next]); setEndsAt(0); };
    const toggle = () => {
        if (running) { setEndsAt(0); return; }
        const seconds = left || MODES[mode];
        setLeft(seconds);
        setEndsAt(Date.now() + seconds * 1000);
    };

    return (
        <section className="pl-card pl-timer">
            <h2>Focus timer</h2>
            <div className="pl-modes">{Object.keys(MODES).map(name => <button type="button" key={name} className={name === mode ? "active" : ""} aria-pressed={name === mode} onClick={() => choose(name)}>{name} {MODES[name] / 60}m</button>)}</div>
            <time role="timer">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</time>
            {!left && <p role="status">{mode === "Focus" ? "Session complete. Take a break." : "Break over. Back to it."}</p>}
            <div>
                <button type="button" className="pl-primary" onClick={toggle}>{running ? <Pause size={16} /> : <Play size={16} />} {running ? "Pause" : "Start"}</button>
                <button type="button" className="pl-secondary" onClick={() => choose(mode)}><RotateCcw size={15} /> Reset</button>
            </div>
        </section>
    );
}
