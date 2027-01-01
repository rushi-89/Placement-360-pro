import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import FacultySidebar from "../components/FacultySidebar";
import "./TechNews.css";
import EmptyState from "../components/ui/EmptyState";

const categories = [
    ["all", "Latest"],
    ["ai", "AI & GenAI"],
    ["emerging", "Emerging Tech"],
    ["cybersecurity", "Cybersecurity"],
    ["software", "Software & Cloud"],
    ["industry", "IT Industry"],
    ["current", "Current Affairs"]
];

const categoryLabel = (value) =>
    categories.find(([key]) => key === value)?.[1] || "Latest";

const sourceInitials = (source = "News publisher") =>
    String(source)
        .split(/[\s.-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part[0])
        .join("")
        .toUpperCase() || "N";

const formatNewsDate = (value) => {
    if (!value) return "Recently published";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recently published";

    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(date);
};

const cleanNewsDescription = (value = "") =>
    String(value)
        .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

export default function TechNews() {
    const role = JSON.parse(localStorage.getItem("user") || "{}")?.role;
    const [category, setCategory] = useState("all");
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState("");
    const [departments, setDepartments] = useState([]);

    const load = useCallback(async (selected = category) => {
        setLoading(true);
        setError("");

        try {
            const data = await apiRequest("/news?category=" + encodeURIComponent(selected));
            setArticles(data.articles || []);
            setUpdatedAt(data.updatedAt || "");
            setDepartments(data.departments || []);
        } catch (requestError) {
            setError(requestError.message || "Unable to load news.");
        } finally {
            setLoading(false);
        }
    }, [category]);

    useEffect(() => {
        load(category);
    }, [category]);

    const refreshFeed = () => load(category);

    return (
        <div className="p360-news-layout">
            {role === "faculty" ? <FacultySidebar /> : <StudentSidebar />}

            <main className="p360-news-main">
                <header className="p360-news-heading">
                    <div>
                        <p className="p360-news-kicker">STAY INFORMED</p>
                        <h1>Tech News & Current Affairs</h1>
                        <p>
                            {role === "faculty"
                                ? "Engineering news and current affairs are tailored to your assigned department(s)."
                                : "Follow emerging technologies, industry developments and current affairs from published news sources."}
                        </p>

                        {role === "faculty" && departments.length > 0 && (
                            <div className="p360-news-departments">
                                <span>Department feed</span>
                                {departments.map(department => (
                                    <b key={department}>{department}</b>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        className="p360-news-refresh"
                        type="button"
                        onClick={refreshFeed}
                        disabled={loading}
                    >
                        <span aria-hidden="true">↻</span>
                        {loading ? "Refreshing…" : "Refresh"}
                    </button>
                </header>

                <nav className="p360-news-filters" aria-label="News categories">
                    {categories.map(([value, label]) => (
                        <button
                            type="button"
                            key={value}
                            className={category === value ? "active" : ""}
                            aria-pressed={category === value}
                            onClick={() => setCategory(value)}
                        >
                            {label}
                        </button>
                    ))}
                </nav>

                <div className="p360-news-feed-status" aria-live="polite">
                    <span className="p360-news-feed-status-dot" />
                    {updatedAt && !loading
                        ? `Updated ${new Intl.DateTimeFormat("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit"
                        }).format(new Date(updatedAt))}`
                        : loading ? "Updating your news feed…" : "Your selected news feed"}
                </div>

                {error && (
                    <div className="p360-news-error" role="alert">
                        <span>{error}</span>
                        <button type="button" onClick={refreshFeed}>Try again</button>
                    </div>
                )}

                {loading ? (
                    <div className="p360-news-grid" aria-label="Loading news articles">
                        {[1, 2, 3, 4, 5, 6].map(number => (
                            <div className="p360-news-skeleton" key={number} />
                        ))}
                    </div>
                ) : !error && articles.length === 0 ? (
                    <EmptyState
                        icon="▤"
                        title="No articles right now"
                        description="There is nothing in this category yet. Try another category or refresh later."
                    />
                ) : !error && (
                    <section className="p360-news-grid" aria-label="Latest news articles">
                        {articles.map((item, index) => {
                            const description = cleanNewsDescription(item.description);
                            const source = item.source || "News publisher";

                            return (
                                <article
                                    className={`p360-news-card${index === 0 ? " p360-news-card-featured" : ""}`}
                                    key={item.link || index}
                                >
                                    <div className="p360-news-card-content">
                                        <div className="p360-news-card-topline">
                                            <div className="p360-news-publisher">
                                                <span className="p360-news-source-mark" aria-hidden="true">
                                                    {sourceInitials(source)}
                                                </span>
                                                <span className="p360-news-source-copy">
                                                    <strong>{source}</strong>
                                                    <small>News publisher</small>
                                                </span>
                                            </div>
                                            <span className="p360-news-category-tag">
                                                {categoryLabel(category)}
                                            </span>
                                        </div>

                                        <div className="p360-news-card-body">
                                            <h2>{item.title}</h2>
                                            {description && <p>{description}</p>}
                                        </div>

                                        <footer className="p360-news-card-footer">
                                            <time
                                                className="p360-news-card-date"
                                                dateTime={item.publishedAt || undefined}
                                            >
                                                <span aria-hidden="true">◷</span>
                                                {formatNewsDate(item.publishedAt)}
                                            </time>
                                            <a
                                                className="p360-news-read-link"
                                                href={item.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={`Read original article: ${item.title}`}
                                            >
                                                Read story <span aria-hidden="true">↗</span>
                                            </a>
                                        </footer>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}

                <p className="p360-news-disclaimer">
                    Articles are provided by external publishers. Open the original source for the full report and context.
                </p>
            </main>
        </div>
    );
}
