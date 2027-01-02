async function defaultKnowledgeIndexer(studentId) {
    const { indexStudentKnowledge } = await import("./embeddingService.js");
    return indexStudentKnowledge(studentId);
}

export function createStudentKnowledgeReindexScheduler(indexer, defer = setImmediate) {
    const jobs = new Map();

    return function scheduleStudentKnowledgeReindex(studentId, reason = "source_update") {
        const id = String(studentId || "").trim();
        if (!id) return false;

        const activeJob = jobs.get(id);
        if (activeJob) {
            activeJob.pending = true;
            activeJob.reasons.add(String(reason || "source_update"));
            return true;
        }

        const job = { pending: false, reasons: new Set([String(reason || "source_update")]) };
        jobs.set(id, job);

        defer(() => {
            void (async () => {
                try {
                    do {
                        job.pending = false;
                        const triggers = [...job.reasons];
                        job.reasons.clear();
                        const result = await indexer(id);
                        console.info("[CareerKnowledge] Student knowledge reindexed", {
                            studentId: id,
                            triggers,
                            ...result
                        });
                    } while (job.pending);
                } catch (error) {
                    console.error("[CareerKnowledge] Automatic reindex failed", {
                        studentId: id,
                        error: error.message
                    });
                } finally {
                    jobs.delete(id);
                }
            })();
        });

        return true;
    };
}

export const scheduleStudentKnowledgeReindex =
    createStudentKnowledgeReindexScheduler(defaultKnowledgeIndexer);
