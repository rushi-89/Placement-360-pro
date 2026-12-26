import "./SkeletonLoader.css";

function SkeletonBlock({ className = "" }) {
    return <span className={`p360-skeleton-block ${className}`} aria-hidden="true" />;
}

function SkeletonStatus({ label }) {
    return <span className="p360-sr-only" role="status" aria-live="polite">Loading {label}…</span>;
}

export function DashboardSkeleton() {
    return (
        <main className="dashboard-content p360-dashboard-skeleton" aria-busy="true">
            <SkeletonStatus label="placement dashboard" />
            <section className="dashboard-hero">
                <div className="p360-skeleton-copy">
                    <SkeletonBlock className="p360-line-short" />
                    <SkeletonBlock className="p360-line-title" />
                    <SkeletonBlock className="p360-line-wide" />
                    <SkeletonBlock className="p360-line-medium" />
                </div>
                <SkeletonBlock className="p360-hero-action" />
            </section>
            <section className="dashboard-section">
                <div className="section-heading"><div><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div><SkeletonBlock className="p360-tag-placeholder" /></div>
                <div className="stats-container">
                    {[1, 2, 3].map(item => <article className="stat-card" key={item}><SkeletonBlock className="p360-icon-placeholder" /><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-number" /><SkeletonBlock className="p360-line-short" /></article>)}
                </div>
            </section>
            <section className="dashboard-section">
                <div className="section-heading"><div><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div></div>
                <div className="quick-actions">
                    {[1, 2, 3, 4].map(item => <article className="action-card p360-skeleton-action" key={item}><SkeletonBlock className="p360-icon-placeholder" /><div><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-wide" /></div></article>)}
                </div>
            </section>
            <section className="dashboard-section distribution-section">
                <div className="section-heading"><div><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div></div>
                <div className="distribution-grid">{[1, 2, 3, 4].map(item => <div key={item}><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-progress-placeholder" /></div>)}</div>
            </section>
            <section className="dashboard-section graduation-section">
                <div className="section-heading"><div><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div></div>
                <div className="year-chips">{[1, 2, 3, 4].map(item => <SkeletonBlock className="p360-year-placeholder" key={item} />)}</div>
            </section>
        </main>
    );
}


export function StudentDashboardContentSkeleton() {
    return (
        <div className="p360-student-dashboard-skeleton" role="status" aria-label="Loading student dashboard" aria-busy="true">
            <span className="p360-sr-only">Loading student dashboard…</span>
            <div className="p360-student-skeleton-stats">
                {[1, 2, 3, 4].map(item => <article key={item}><SkeletonBlock className="p360-icon-placeholder" /><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-number" /><SkeletonBlock className="p360-line-short" /></article>)}
            </div>
            <div className="p360-student-skeleton-panels">
                <article><SkeletonBlock className="p360-line-heading" /><SkeletonBlock className="p360-line-medium" /><div className="p360-student-skeleton-circle" /><SkeletonBlock className="p360-line-wide" /><SkeletonBlock className="p360-line-wide" /></article>
                <article><SkeletonBlock className="p360-line-heading" />{[1,2,3].map(item=><div className="p360-student-skeleton-row" key={item}><SkeletonBlock className="p360-line-medium"/><SkeletonBlock className="p360-line-short"/></div>)}</article>
            </div>
            <article className="p360-student-skeleton-feedback"><SkeletonBlock className="p360-line-heading"/><SkeletonBlock className="p360-line-wide"/><SkeletonBlock className="p360-line-wide"/></article>
        </div>
    );
}

export function StudentDirectorySkeleton() {
    return (
        <main className="placement-students-page p360-students-skeleton" aria-busy="true">
            <SkeletonStatus label="student directory" />
            <header className="students-header"><SkeletonBlock className="p360-line-title" /><SkeletonBlock className="p360-line-wide" /></header>
            <section className="students-section"><SkeletonBlock className="p360-line-heading" /><div className="p360-student-import-placeholder"><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-filter-placeholder" /></div></section>
            <section className="students-section">
                <SkeletonBlock className="p360-line-heading" />
                <div className="students-filter-bar">{[1, 2, 3, 4].map(item => <SkeletonBlock className="p360-student-filter-placeholder" key={item} />)}</div>
                <div className="students-table-container">
                    <table className="students-table"><thead><tr>{["Name", "Email", "Branch", "Graduation Year", "Status", "Actions"].map(label => <th key={label}>{label}</th>)}</tr></thead>
                        <tbody>{Array.from({ length: 7 }, (_, row) => <tr key={row}>{Array.from({ length: 6 }, (_, col) => <td key={col}><SkeletonBlock className={col === 1 ? "p360-line-wide" : col === 5 ? "p360-action-placeholder" : "p360-line-medium"} /></td>)}</tr>)}</tbody>
                    </table>
                </div>
            </section>
        </main>
    );
}

export function FacultyManagementSkeleton() {
    return (
        <div className="p360-faculty-directory-skeleton" role="status" aria-label="Loading faculty directory" aria-busy="true">
            <span className="p360-sr-only">Loading faculty directory…</span>
            <div className="p360-faculty-directory-head">{[1,2,3,4,5].map(item => <SkeletonBlock className="p360-line-medium" key={item} />)}</div>
            {Array.from({length:5},(_,row)=><div className="p360-faculty-directory-row" key={row}>{[1,2,3,4,5].map(item=><SkeletonBlock className="p360-line-medium" key={item}/>)}</div>)}
        </div>
    );
}

export function TableSkeleton({ rows = 6, columns = 5 }) {
    return (
        <div className="p360-table-skeleton" role="status" aria-label="Loading table" aria-busy="true">
            <span className="p360-sr-only">Loading records…</span>
            <div className="p360-table-skeleton-toolbar"><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-filter-placeholder" /></div>
            <div className="p360-table-skeleton-head" style={{ "--skeleton-columns": columns }}>{Array.from({ length: columns }, (_, index) => <SkeletonBlock className="p360-line-medium" key={index} />)}</div>
            {Array.from({ length: rows }, (_, row) => <div className="p360-table-skeleton-row" style={{ "--skeleton-columns": columns }} key={row}>{Array.from({ length: columns }, (_, column) => <SkeletonBlock className={column === 0 ? "p360-line-medium" : "p360-line-short"} key={column} />)}</div>)}
        </div>
    );
}

export function AnalyticsSkeleton() {
    return (
        <main className="analytics-page p360-analytics-skeleton" aria-busy="true">
            <SkeletonStatus label="student performance analytics" />
            <header className="analytics-header"><SkeletonBlock className="p360-line-title" /><SkeletonBlock className="p360-line-wide" /></header>
            <section className="analytics-section"><SkeletonBlock className="p360-line-heading" /><div className="analytics-stats">{[1, 2, 3, 4, 5].map(item => <div className="analytics-card" key={item}><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-number" /></div>)}</div></section>
            <section className="analytics-section"><SkeletonBlock className="p360-line-heading" /><div className="analytics-table-container"><table className="analytics-table"><thead><tr>{["Name", "Email", "Branch", "Average Score", "Completed Interviews"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{Array.from({ length: 5 }, (_, row) => <tr key={row}>{Array.from({ length: 5 }, (_, col) => <td key={col}><SkeletonBlock className={col === 1 ? "p360-line-wide" : "p360-line-medium"} /></td>)}</tr>)}</tbody></table></div></section>
            <section className="analytics-section"><SkeletonBlock className="p360-line-heading" /><div className="analytics-table-container"><table className="analytics-table"><thead><tr>{["Branch", "Total Interviews", "Average Score", "Highest Score"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{Array.from({ length: 4 }, (_, row) => <tr key={row}>{Array.from({ length: 4 }, (_, col) => <td key={col}><SkeletonBlock className="p360-line-medium" /></td>)}</tr>)}</tbody></table></div></section>
        </main>
    );
}

export function ContentSkeleton() {
    return (
        <div className="p360-content-skeleton" role="status" aria-label="Loading placement drives" aria-busy="true">
            <span className="p360-sr-only">Loading placement drives…</span>
            <div className="p360-drive-skeleton-grid">{[1, 2].map(item => <article className="p360-skeleton-card" key={item}><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-wide" /><div className="p360-drive-skeleton-meta"><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-short" /></div><SkeletonBlock className="p360-line-wide" /></article>)}</div>
        </div>
    );
}
