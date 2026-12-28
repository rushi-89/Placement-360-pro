export const APPLICATION_STATUSES = Object.freeze([
    "applied",
    "shortlisted",
    "rejected",
    "selected"
]);

export const isValidApplicationStatus = value =>
    APPLICATION_STATUSES.includes(String(value ?? "").trim().toLowerCase());

export function normalizeApplicationStatus(value) {
    const normalized = String(value ?? "").trim().toLowerCase();
    return isValidApplicationStatus(normalized) ? normalized : "applied";
}

// Older application documents predate the status-history array. Show their
// recorded current status without inventing intermediate status changes.
export function getApplicationStatusHistory(application = {}) {
    const history = Array.isArray(application.statusHistory)
        ? application.statusHistory.filter(entry => entry && isValidApplicationStatus(entry.status))
        : [];

    if (history.length) return history.map(entry => ({ ...entry }));

    return [{
        status: normalizeApplicationStatus(application.status),
        note: "Detailed update history is not available for this earlier application.",
        changedAt: application.updatedAt || application.appliedAt || application.createdAt || null,
        changedBy: null,
        legacy: true
    }];
}
