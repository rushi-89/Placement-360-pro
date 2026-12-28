export function canDeleteArchivedResume(resume, activeResumeId = null) {
    if (!resume || resume.status !== "analyzed" || resume.isCurrent !== false) {
        return false;
    }

    if (activeResumeId && String(activeResumeId) === String(resume._id)) {
        return false;
    }

    return true;
}
