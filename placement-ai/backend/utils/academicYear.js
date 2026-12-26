const DEFAULT_COURSE_DURATION_YEARS = 4;
const ACADEMIC_TIME_ZONE = "Asia/Kolkata";

export const getCurrentAcademicYear = (date = new Date()) => {
    const parts = new Intl.DateTimeFormat("en-IN", {
        timeZone: ACADEMIC_TIME_ZONE,
        year: "numeric",
        month: "numeric"
    }).formatToParts(date);

    const year = Number(parts.find(part => part.type === "year")?.value);
    const month = Number(parts.find(part => part.type === "month")?.value);
    const startYear = month >= 7 ? year : year - 1;
    const endYear = startYear + 1;

    return {
        startYear,
        endYear,
        label: `${startYear}-${String(endYear).slice(-2)}`
    };
};

/**
 * Placement 360 currently models a four-year undergraduate programme.
 * Graduation year is the calendar year in which the student completes the
 * programme. The academic year runs from July through the following June.
 */
export const classifyStudentAcademicYear = (
    graduationYear,
    date = new Date()
) => {
    const academicYear = getCurrentAcademicYear(date);
    const year = Number(graduationYear);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return {
            status: "needs_review",
            yearOfStudy: null,
            academicYear
        };
    }

    if (year < academicYear.endYear) {
        return {
            status: "graduated",
            yearOfStudy: null,
            academicYear
        };
    }

    const yearsUntilGraduation = year - academicYear.endYear;
    const yearOfStudy = DEFAULT_COURSE_DURATION_YEARS - yearsUntilGraduation;

    if (yearOfStudy < 1) {
        return {
            status: "not_started",
            yearOfStudy: null,
            academicYear
        };
    }

    if (yearOfStudy > DEFAULT_COURSE_DURATION_YEARS) {
        return {
            status: "graduated",
            yearOfStudy: null,
            academicYear
        };
    }

    return {
        status: "current",
        yearOfStudy,
        academicYear
    };
};
