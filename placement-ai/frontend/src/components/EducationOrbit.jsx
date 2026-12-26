import "./education-orbit.css";

const nodes = [
  { label: "Progress", icon: "↗" },
  { label: "Goals", icon: "◎" },
  { label: "Training", icon: "⌘" },
  { label: "Learning", icon: "◇" },
  { label: "Analytics", icon: "▥" },
  { label: "Ideas", icon: "✧" },
  { label: "Reading", icon: "▤" },
  { label: "Skills", icon: "✳" },
];

export default function EducationOrbit() {
  return (
    <div className="eo" aria-hidden="true">
      <div className="eo-stage">
        <div className="eo-rings">
          <span /><span /><span /><span />
          <div className="eo-core">
            <div className="eo-globe"><span className="eo-cap">◆</span></div>
            <span className="eo-core-caption">LEARN · PRACTISE · GROW</span>
          </div>
          {nodes.map((node, index) => (
            <div className="eo-node" key={node.label} style={{ "--node-index": index }}>
              <span>{node.icon}</span><small>{node.label}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
