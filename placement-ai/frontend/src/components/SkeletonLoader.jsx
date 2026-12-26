import "./SkeletonLoader.css";

function SkeletonBlock({ className = "" }) {
    return <span className={`p360-skeleton-block ${className}`} aria-hidden="true" />;
}

export function DashboardSkeleton() {
    return (
        <main className="p360-loading-page" role="status" aria-label="Loading dashboard" aria-busy="true">
            <span className="p360-sr-only">Loading dashboard content…</span>
            <div className="p360-skeleton-nav"><SkeletonBlock className="p360-brand-placeholder" /><SkeletonBlock className="p360-nav-placeholder" /><SkeletonBlock className="p360-avatar-placeholder" /></div>
            <div className="p360-skeleton-content">
                <section className="p360-skeleton-hero"><div><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-title" /><SkeletonBlock className="p360-line-wide" /><SkeletonBlock className="p360-line-medium" /></div><SkeletonBlock className="p360-hero-action" /></section>
                <div className="p360-skeleton-section-heading"><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div>
                <div className="p360-skeleton-grid p360-skeleton-grid-3">{[1,2,3].map(item => <div className="p360-skeleton-card" key={item}><SkeletonBlock className="p360-icon-placeholder" /><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-number" /><SkeletonBlock className="p360-line-short" /></div>)}</div>
                <div className="p360-skeleton-section-heading"><SkeletonBlock className="p360-line-short" /><SkeletonBlock className="p360-line-heading" /></div>
                <div className="p360-skeleton-grid p360-skeleton-grid-2">{[1,2,3,4].map(item => <div className="p360-skeleton-card p360-skeleton-card-row" key={item}><SkeletonBlock className="p360-icon-placeholder" /><div><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-wide" /></div></div>)}</div>
            </div>
        </main>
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
        <main className="p360-loading-content" role="status" aria-label="Loading analytics" aria-busy="true">
            <span className="p360-sr-only">Loading analytics…</span>
            <SkeletonBlock className="p360-line-title" />
            <SkeletonBlock className="p360-line-wide" />
            <div className="p360-skeleton-grid p360-skeleton-grid-3">{[1,2,3].map(item => <div className="p360-skeleton-card" key={item}><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-number" /></div>)}</div>
            <div className="p360-skeleton-card"><SkeletonBlock className="p360-line-heading" /><TableSkeleton rows={4} columns={5} /></div>
        </main>
    );
}

export function ContentSkeleton() {
    return (
        <div className="p360-content-skeleton" role="status" aria-label="Loading content" aria-busy="true">
            <span className="p360-sr-only">Loading content…</span>
            <SkeletonBlock className="p360-line-title" />
            <SkeletonBlock className="p360-line-wide" />
            <div className="p360-skeleton-grid p360-skeleton-grid-2">{[1,2,3,4].map(item => <div className="p360-skeleton-card" key={item}><SkeletonBlock className="p360-line-medium" /><SkeletonBlock className="p360-line-wide" /><SkeletonBlock className="p360-line-short" /></div>)}</div>
        </div>
    );
}
