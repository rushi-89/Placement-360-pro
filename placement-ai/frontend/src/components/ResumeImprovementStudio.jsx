import { useEffect, useState } from "react";
import { Copy, Download, FilePenLine, Sparkles } from "lucide-react";
import { apiRequest } from "../services/api";
import "./ResumeImprovementStudio.css";

function ImprovementReport({ report, onCopy }) {
    return <div className="resume-studio-report">
        <section className="resume-studio-summary">
            <div className="resume-studio-section-heading">
                <h3>Professional summary</h3>
                <button type="button" onClick={() => onCopy(report.summaryRewrite)}><Copy size={14} /> Copy rewrite</button>
            </div>
            {report.summaryOriginal && <div className="resume-studio-original"><span>Current resume summary</span><p>{report.summaryOriginal}</p></div>}
            <div className="resume-studio-suggested"><span>AI suggested summary · Draft</span><p>{report.summaryRewrite}</p></div>
        </section>
        {report.rewrites?.length > 0 && <section className="resume-studio-rewrites">
            <h3>Project and experience rewrites</h3>
            {report.rewrites.map((item,index)=><article className="resume-studio-rewrite" key={item.section + item.itemIndex + index}>
                <div className="resume-studio-rewrite-heading">
                    <div><span>{item.section === "project" ? "PROJECT" : "EXPERIENCE"}</span><h4>{item.itemLabel}</h4></div>
                    <b className={"resume-studio-priority " + item.priority.toLowerCase()}>{item.priority} priority</b>
                </div>
                <div className="resume-studio-original"><span>Original evidence</span><p>{item.originalText}</p></div>
                <div className="resume-studio-suggested">
                    <span>Suggested rewrite · Draft</span><p>{item.improvedText}</p>
                    <button type="button" onClick={() => onCopy(item.improvedText)}><Copy size={13} /> Copy rewrite</button>
                </div>
                {item.rationale && <p className="resume-studio-rationale"><b>Why this helps:</b> {item.rationale}</p>}
            </article>)}
        </section>}
        {report.priorityFixes?.length > 0 && <section className="resume-studio-fixes">
            <h3>Priority improvements</h3>
            {report.priorityFixes.map((item,index)=><div className="resume-studio-fix" key={index}>
                <span className={"resume-studio-priority " + item.priority.toLowerCase()}>{item.priority}</span>
                <div><b>{item.title}</b><p>{item.detail}</p></div>
            </div>)}
        </section>}
        {report.checklist?.length > 0 && <section className="resume-studio-checklist">
            <h3>Before submitting your resume</h3>
            <ul>{report.checklist.map((item,index)=><li key={index}>{item}</li>)}</ul>
        </section>}
        <p className="resume-studio-disclaimer">These are AI-generated drafts based on information already extracted from your resume. Check every detail for accuracy before using them. Your uploaded resume file is never changed.</p>
    </div>;
}

function buildImprovementPack(report) {
    const sections = [
        "PLACEMENT-360 · RESUME IMPROVEMENT DRAFT",
        "Generated: " + new Date(report.createdAt).toLocaleString("en-IN"),
        "",
        "PROFESSIONAL SUMMARY",
        report.summaryRewrite || "",
        "",
        "PROJECT AND EXPERIENCE REWRITES",
        ...(report.rewrites || []).flatMap(item => [
            "[" + item.section.toUpperCase() + "] " + item.itemLabel,
            "Original: " + item.originalText,
            "Suggested: " + item.improvedText,
            "Reason: " + (item.rationale || "—"),
            ""
        ]),
        "PRIORITY IMPROVEMENTS",
        ...(report.priorityFixes || []).map((item,index) => (index + 1) + ". [" + item.priority + "] " + item.title + " — " + item.detail),
        "",
        "FINAL CHECKLIST",
        ...(report.checklist || []).map(item => "- " + item)
    ];
    return sections.join("\n");
}

export default function ResumeImprovementStudio({ resumeId }) {
    const [reports, setReports] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        const loadReports = async () => {
            setLoadingHistory(true);
            setError("");
            try {
                const data = await apiRequest("/students/me/resumes/" + resumeId + "/improvements", { redirectOn401: false });
                if (!cancelled) setReports(data.reports || []);
            } catch (err) {
                if (!cancelled) setError(err.message || "Unable to load improvement history.");
            } finally {
                if (!cancelled) setLoadingHistory(false);
            }
        };
        if (resumeId) loadReports();
        return () => { cancelled = true; };
    }, [resumeId]);

    const generate = async () => {
        setError("");
        setMessage("");
        setGenerating(true);
        try {
            const data = await apiRequest("/students/me/resumes/" + resumeId + "/improvements", {
                method: "POST",
                body: JSON.stringify({})
            });
            setReports(current => [data.report, ...current].slice(0, 5));
            setMessage("Your improvement draft is ready. Review every suggestion before using it.");
        } catch (err) {
            setError(err.message || "Unable to generate resume improvements.");
        } finally {
            setGenerating(false);
        }
    };

    const copyText = async value => {
        try {
            await navigator.clipboard.writeText(value);
            setMessage("Copied to clipboard.");
        } catch {
            setError("Clipboard access is unavailable. Select and copy the suggested text manually.");
        }
    };

    const downloadPack = report => {
        const blob = new Blob([buildImprovementPack(report)], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "Placement-360-Resume-Improvement.txt";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setMessage("Improvement pack downloaded.");
    };

    return <section className="resume-studio-panel">
        <div className="resume-studio-heading">
            <span><FilePenLine size={19} /></span>
            <div><h2>AI Resume Improvement Studio</h2><p>Turn the analysis into stronger, truthful resume wording. Review and copy drafts without changing your uploaded file.</p></div>
        </div>
        <div className="resume-studio-generate-row">
            <p>Generate a clearer professional summary, project and experience rewrites, and a prioritized improvement checklist.</p>
            <button type="button" onClick={generate} disabled={generating}>
                <Sparkles size={16} />{generating ? "Generating drafts…" : reports.length ? "Generate new drafts" : "Generate improvements"}
            </button>
        </div>
        {error && <p className="resume-studio-feedback error" role="alert">{error}</p>}
        {message && <p className="resume-studio-feedback success" role="status">{message}</p>}
        {loadingHistory ? <p className="resume-studio-empty">Loading improvement drafts…</p> : !reports.length ?
            <p className="resume-studio-empty">No improvement drafts yet. Generate one to get suggestions based on your active resume.</p> :
            <>
                <div className="resume-studio-latest-heading">
                    <h3>Latest improvement draft</h3>
                    <button type="button" onClick={() => downloadPack(reports[0])}><Download size={14} /> Download improvement pack</button>
                </div>
                <ImprovementReport report={reports[0]} onCopy={copyText} />
                {reports.length > 1 && <details className="resume-studio-history">
                    <summary>Previous improvement drafts ({reports.length - 1})</summary>
                    {reports.slice(1).map(report=><details className="resume-studio-history-item" key={report._id}>
                        <summary>{new Date(report.createdAt).toLocaleString("en-IN")}</summary>
                        <ImprovementReport report={report} onCopy={copyText} />
                        <button className="resume-studio-history-download" type="button" onClick={() => downloadPack(report)}><Download size={13} /> Download this draft</button>
                    </details>)}
                </details>}
            </>
        }
    </section>;
}
