import "./ui.css";

export default function EmptyState({
  title,
  description,
  action,
  icon = "◇",
  className = ""
}) {
  return (
    <section className={`p360-empty ${className}`.trim()} aria-live="polite">
      <div className="p360-empty__icon" aria-hidden="true">{icon}</div>
      <div className="p360-empty__content">
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="p360-empty__action">{action}</div>}
    </section>
  );
}
