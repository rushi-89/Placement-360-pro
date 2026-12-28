import { useRef, useState } from "react";
import "./EducationOrbit.css";

// Icons are drawn in a -20..20 box
const ICONS = [
  {
    name: "Progress",
    art: (
      <>
        <path d="M-17 17H17M-13 17V6M-4 17V1M5 17V-4M14 17V-9" />
        <path d="M-16 -3L-5 -12L1 -8L13 -18M6 -18H13V-11" />
      </>
    ),
  },
  {
    name: "Goals",
    art: (
      <>
        <circle r="15" />
        <circle r="8" />
        <circle r="2" />
        <path d="M1 -1L18 -18M12 -18V-12H18" />
      </>
    ),
  },
  {
    name: "Training",
    art: (
      <>
        <circle cx="-11" cy="-12" r="4" />
        <path d="M-17 18V-3H-6L3 -8M-6 -3V6H-13M-9 6V18M2 -16H19V4H2ZM6 -1V-5M11 -1V-10M15 -1V-7M10 4V11M5 17L10 11L15 17" />
      </>
    ),
  },
  {
    name: "Global learning",
    art: (
      <>
        <path d="M0 -18L17 -11L0 -4L-17 -11ZM-9 -7V0Q0 4 9 0V-7M15 -10V-1" />
        <circle cy="9" r="11" />
        <ellipse cy="9" rx="5" ry="11" />
        <path d="M-11 9H11" />
      </>
    ),
  },
  {
    name: "Analytics",
    art: (
      <>
        <path d="M-17 16V4H-10V16M-6 16V-12H1V16M5 -5V-16H12V-7M-19 16H3" />
        <circle cx="8" cy="5" r="8" />
        <path d="M14 11L19 17" />
      </>
    ),
  },
  {
    name: "Ideas",
    art: <path d="M-6 8C-6 3 -12 1 -12 -6A12 12 0 0 1 12 -6C12 1 6 3 6 8ZM-5 13H5M-3 18H3" />,
  },
  {
    name: "Reading",
    art: <path d="M0 -12Q-9 -17 -19 -13V14Q-9 10 0 15Q9 10 19 14V-13Q9 -17 0 -12V15M-14 -6H-5M-14 0H-5M-14 6H-5M5 -6H14M5 0H14M5 6H14" />,
  },
  {
    name: "Skills",
    art: (
      <>
        <path d="M-9 19V11C-18 5 -19 -8 -10 -15C0 -22 15 -17 15 -4L19 5H15V11Q15 14 11 14H7V19" />
        <circle cx="-4" cy="-6" r="4.5" />
        <circle cx="-4" cy="-6" r="7" strokeDasharray="2.5 3" />
        <circle cx="5" cy="3" r="3" />
        <circle cx="5" cy="3" r="5" strokeDasharray="2 2.4" />
      </>
    ),
  },
];

// reverse: true = anticlockwise
const RINGS = [
  { r: 362, width: 1.2, dash: "140 30 8 30", color: "var(--eo-mid)", duration: 90, opacity: 0.55 },
  { r: 340, width: 1, dash: "2 10", color: "var(--eo-mid)", duration: 70, reverse: true, opacity: 0.7 },
  { r: 292, width: 1.2, color: "var(--eo-soft)", duration: 60, opacity: 0.7 },
  { r: 238, width: 8, dash: "2 7", color: "var(--eo-mid)", duration: 80, opacity: 0.45 },
  { r: 218, width: 2.5, dash: "260 80 120 60", color: "var(--eo-main)", duration: 26, reverse: true, opacity: 0.75 },
  { r: 196, width: 18, dash: "54 9", color: "url(#eo-seg)", duration: 34, opacity: 0.9 },
  { r: 174, width: 1.5, dash: "6 6", color: "var(--eo-mid)", duration: 40, reverse: true },
  { r: 152, width: 7, dash: "150 50 40 50", color: "var(--eo-accent)", duration: 18, opacity: 0.8 },
  { r: 136, width: 1, color: "var(--eo-soft)", duration: 30 },
];

const ORBIT_RADIUS = 292;

export default function EducationOrbit() {
  const [active, setActive] = useState(null);
  const tiltRef = useRef(null);

  const tilt = (e) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    tiltRef.current.style.transform = `rotateX(${-y * 14}deg) rotateY(${x * 14}deg)`;
  };

  const resetTilt = () => {
    tiltRef.current.style.transform = "";
  };

  return (
    <div
      className="eo"
      onPointerMove={tilt}
      onPointerLeave={resetTilt}
      onPointerDown={() => setActive(null)}
    >
      <div className={`eo-stage${active ? " eo-paused" : ""}`}>
        <div className="eo-tilt" ref={tiltRef}>
          <div className="eo-glow" />
          <svg viewBox="0 0 800 800" aria-label="Education hub">
            <defs>
              <linearGradient id="eo-seg" x1="0" y1="0" x2="1" y2="1">
                <stop style={{ stopColor: "var(--eo-light)" }} />
                <stop offset="1" style={{ stopColor: "var(--eo-main)" }} />
              </linearGradient>
              <radialGradient id="eo-ball" cx=".38" cy=".3" r=".8">
                <stop style={{ stopColor: "var(--eo-light)" }} />
                <stop offset=".55" style={{ stopColor: "var(--eo-main)" }} />
                <stop offset="1" style={{ stopColor: "var(--eo-deep)" }} />
              </radialGradient>
            </defs>

            <g transform="translate(400 400)">
              <path d="M-385 0H-245M245 0H385M0 -385V-245M0 245V385" style={{ stroke: "var(--eo-soft)" }} opacity=".5" />

              {RINGS.map((ring) => (
                <circle
                  key={ring.r}
                  className={`eo-spin${ring.reverse ? " eo-reverse" : ""}`}
                  style={{ animationDuration: `${ring.duration}s`, stroke: ring.color }}
                  r={ring.r}
                  fill="none"
                  strokeWidth={ring.width}
                  strokeDasharray={ring.dash}
                  opacity={ring.opacity}
                />
              ))}

              {/* centre disk */}
              <g className="eo-core">
                <circle r="120" fill="#fff" style={{ stroke: "var(--eo-edge)" }} strokeWidth="2" />
                <circle r="106" fill="url(#eo-ball)" />
                <g fill="none" stroke="#fff" opacity=".22" strokeWidth="1.5">
                  <ellipse rx="42" ry="106" />
                  <ellipse rx="80" ry="106" />
                  <path d="M-106 0H106M-92 -52H92M-92 52H92M0 -106V106" />
                </g>
              </g>

              {/* graduation cap */}
              <g className="eo-cap" fill="#fff">
                <path d="M0 -55L84 -21L0 13L-84 -21Z" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
                <path d="M-47 6L0 25L47 6V39Q0 68 -47 39Z" />
                <path d="M67 -12V34" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
                <rect x="61" y="32" width="12" height="24" rx="5" />
              </g>

              {/* orbiting icons */}
              <g className="eo-orbit eo-spin">
                {ICONS.map((icon, i) => {
                  const angle = -30 + i * (360 / ICONS.length);
                  return (
                    <g key={icon.name} transform={`rotate(${angle}) translate(0 ${-ORBIT_RADIUS}) rotate(${-angle})`}>
                      {/* counter-rotation keeps the icon upright */}
                      <g className="eo-upright eo-spin eo-reverse">
                        <g
                          className={`eo-icon${active === icon.name ? " eo-on" : ""}`}
                          tabIndex={0}
                          role="button"
                          aria-label={icon.name}
                          onPointerEnter={(e) => e.pointerType === "mouse" && setActive(icon.name)}
                          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setActive(icon.name);
                          }}
                          onFocus={() => setActive(icon.name)}
                          onBlur={() => setActive(null)}
                        >
                          <circle className="eo-chip" r="39" />
                          <g className="eo-glyph">{icon.art}</g>
                        </g>
                      </g>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        </div>
        <div className={`eo-label${active ? " eo-show" : ""}`} aria-live="polite">
          {active}
        </div>
      </div>
    </div>
  );
}
