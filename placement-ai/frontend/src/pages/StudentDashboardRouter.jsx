import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import StudentDashboard from "./StudentDashboard";
import StudentSidebar from "../components/StudentSidebar";
import TrainingSessions from "../components/TrainingSessions";
import { StudentWorkspaceSkeleton } from "../components/SkeletonLoader";

function AcademicYearNotice({ status }) {
    const message = status === "not_started"
        ? "The graduation year on your record places you outside the active student cohorts for this academic session."
        : status === "graduated"
            ? "The graduation year on your record indicates that your programme has already ended."
            : "Your graduation year is missing or needs to be corrected before we can assign the right student dashboard.";

    return (
        <div className="early-year-layout">
            <StudentSidebar audience="earlyYear" />
            <main className="early-year-main">
                <section className="early-year-academic-card" role="status">
                    <span className="early-year-eyebrow">ACADEMIC INFORMATION REVIEW</span>
                    <h1 style={{ margin: "10px 0", color: "#173442" }}>We need to verify your academic year</h1>
                    <p style={{ color: "#58727a", lineHeight: 1.7 }}>{message}</p>
                    <p style={{ color: "#71858c", lineHeight: 1.7 }}>
                        Please contact your Placement Office so the academic information in your student record can be checked.
                        Your dashboard will be assigned after the record is corrected.
                    </p>
                </section>
                <TrainingSessions />
            </main>
        </div>
    );
}

function StudentDashboardRouter() {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const loadAcademicYear = async () => {
            try {
                const data = await apiRequest("/students/me/academic-year", { redirectOn401: false });
                if (!data.success) {
                    throw new Error(data.message || "Unable to determine your academic year.");
                }

                if (active) {
                    setResult(data);
                    const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
                    localStorage.setItem("user", JSON.stringify({
                        ...storedUser,
                        ...data.student,
                        academicYearInfo: data.academicYear
                    }));
                }
            } catch (requestError) {
                if (active) {
                    setError(requestError.status === 401
                        ? "Your sign-in session was rejected while loading academic information. Please sign in again."
                        : requestError.message || "Unable to load your academic information.");
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        loadAcademicYear();
        return () => { active = false; };
    }, []);

    if (loading) {
        return (
            <div className="student-layout"><StudentSidebar /><main className="student-main"><StudentWorkspaceSkeleton /></main></div>
        );
    }

    if (error) {
        return (
            <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, color: "#8b3030", background: "#f4f7f7" }}>
                {error}
            </main>
        );
    }

    const academicYear = result?.academicYear;
    if (academicYear?.status !== "current") {
        return <AcademicYearNotice status={academicYear?.status || "needs_review"} />;
    }

    if ([1, 2, 3, 4].includes(academicYear.yearOfStudy)) {
        return <StudentDashboard />;
    }

    return <AcademicYearNotice status="needs_review" />;
}

export default StudentDashboardRouter;
