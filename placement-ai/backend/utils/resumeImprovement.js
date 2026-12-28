const cleanText = (value, limit = 1200) => String(value ?? "").trim().slice(0, limit);

function sourceText(section, item) {
    if (section === "project") {
        return [
            item.name,
            item.description,
            item.technologies?.length ? "Technologies: " + item.technologies.join(", ") : "",
            item.outcomes ? "Outcome: " + item.outcomes : "",
            item.link ? "Link: " + item.link : ""
        ].map(value => cleanText(value, 700)).filter(Boolean).join("\n").slice(0, 1800);
    }
    return [
        item.role,
        item.organization,
        item.duration,
        item.description,
        item.skills?.length ? "Skills: " + item.skills.join(", ") : ""
    ].map(value => cleanText(value, 700)).filter(Boolean).join("\n").slice(0, 1800);
}

export function normalizeResumeImprovement(raw, analysis) {
    if (!raw || !String(raw.summaryRewrite || "").trim()) return null;
    const projects = Array.isArray(analysis?.projects) ? analysis.projects : [];
    const experiences = Array.isArray(analysis?.workExperience) ? analysis.workExperience : [];
    const seen = new Set();
    const rewrites = Array.isArray(raw.rewrites)
        ? raw.rewrites.slice(0, 12).map(item => {
            const section = item?.section === "project" || item?.section === "experience" ? item.section : "";
            const itemIndex = Number(item?.itemIndex);
            if (!section || !Number.isInteger(itemIndex) || itemIndex < 0) return null;
            const identity = section + ":" + itemIndex;
            if (seen.has(identity)) return null;
            const source = section === "project" ? projects[itemIndex] : experiences[itemIndex];
            if (!source) return null;
            const originalText = sourceText(section, source);
            const improvedText = cleanText(item?.improvedText, 1600);
            if (!originalText || !improvedText) return null;
            seen.add(identity);
            return {
                section,
                itemIndex,
                itemLabel: cleanText(
                    section === "project"
                        ? source.name || "Project " + (itemIndex + 1)
                        : [source.role, source.organization].filter(Boolean).join(" · ") || "Experience " + (itemIndex + 1),
                    180
                ),
                originalText,
                improvedText,
                rationale: cleanText(item?.rationale, 600),
                priority: ["High", "Medium", "Low"].includes(item?.priority) ? item.priority : "Medium"
            };
        }).filter(Boolean)
        : [];
    const priorityFixes = Array.isArray(raw.priorityFixes)
        ? raw.priorityFixes.slice(0, 8).map(item => ({
            priority: ["High", "Medium", "Low"].includes(item?.priority) ? item.priority : "Medium",
            title: cleanText(item?.title, 140),
            detail: cleanText(item?.detail, 700)
        })).filter(item => item.title && item.detail)
        : [];
    const checklist = Array.isArray(raw.checklist)
        ? [...new Set(raw.checklist.map(item => cleanText(item, 240)).filter(Boolean))].slice(0, 10)
        : [];
    return {
        summaryOriginal: cleanText(analysis?.profileSummary, 1200),
        summaryRewrite: cleanText(raw.summaryRewrite, 1600),
        rewrites,
        priorityFixes,
        checklist
    };
}
