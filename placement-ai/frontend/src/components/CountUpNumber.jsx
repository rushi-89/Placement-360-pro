import { useEffect, useState } from "react";

export default function CountUpNumber({ value = 0, decimals = 0, suffix = "", duration = 900 }) {
    const numericValue = Number(value);
    const target = Number.isFinite(numericValue) ? numericValue : 0;
    const [displayValue, setDisplayValue] = useState(0);

    useEffect(() => {
        let frameId;
        let startTime;

        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (reduceMotion || target === 0) {
            setDisplayValue(target);
            return undefined;
        }

        const animate = (timestamp) => {
            if (startTime === undefined) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            setDisplayValue(target * easedProgress);

            if (progress < 1) {
                frameId = window.requestAnimationFrame(animate);
            } else {
                setDisplayValue(target);
            }
        };

        frameId = window.requestAnimationFrame(animate);
        return () => window.cancelAnimationFrame(frameId);
    }, [target, duration]);

    return <span className="count-up-number" style={{ display: "inline", fontSize: "inherit", fontWeight: "inherit", color: "inherit", letterSpacing: "inherit", lineHeight: "inherit" }}>{displayValue.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}
