import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import "./StudentSidebar.css";

const links = [
    { to: "/dashboard", label: "Overview", icon: "⌂" },
    { to: "/student-profile", label: "My Profile", icon: "◎" },
    { to: "/resume-analyzer", label: "Resume Analyzer", icon: "▤" },
    { to: "/study-planner", label: "Study Planner", icon: "▦" },
    { to: "/aptitude-preparation", label: "Aptitude Preparation", icon: "◉" },
    { to: "/career-mentor", label: "AI Career Mentor", icon: "✧" },
    { to: "/career-intelligence", label: "Career Intelligence", icon: "◎" },
    { to: "/career-planner", label: "Career Planner", icon: "▦" },
    { to: "/ai-interview", label: "AI Mock Interview", icon: "✧" },
    { to: "/student-placement-drives", label: "Placement Drives", icon: "▤" },
    { to: "/student-applications", label: "My Applications", icon: "✓" },
    { to: "/student/notifications", label: "Notifications", icon: "✉" },
    { to: "/interview-history", label: "Interview History", icon: "◷" }
];

const getCachedAudience = () => {
    try {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        const year = Number(user.academicYearInfo?.yearOfStudy);
        if ([1, 2, 3].includes(year)) return "earlyYear";
        if (year === 4) return "finalYear";
    } catch {
        // Resolve the student cohort from the authenticated API below.
    }
    return null;
};

export default function StudentSidebar({ audience }) {
    const location = useLocation();
    const navigate = useNavigate();
    const [resolvedAudience, setResolvedAudience] = useState(
        audience || getCachedAudience() || "loading"
    );

    useEffect(() => {
        if (audience) {
            setResolvedAudience(audience);
            return undefined;
        }

        let active = true;
        const cachedAudience = getCachedAudience();
        if (cachedAudience) {
            setResolvedAudience(cachedAudience);
        }

        apiRequest("/students/me/academic-year")
            .then(data => {
                if (!active) return;
                const year = Number(data.academicYear?.yearOfStudy);
                const nextAudience = [1, 2, 3].includes(year)
                    ? "earlyYear"
                    : year === 4
                        ? "finalYear"
                        : "needsReview";
                setResolvedAudience(nextAudience);

                const user = JSON.parse(localStorage.getItem("user") || "{}");
                localStorage.setItem("user", JSON.stringify({
                    ...user,
                    ...data.student,
                    academicYearInfo: data.academicYear
                }));
            })
            .catch(() => {
                if (active && !cachedAudience) setResolvedAudience("needsReview");
            });

        return () => { active = false; };
    }, [audience]);

    const visibleLinks = resolvedAudience === "earlyYear"
        ? links.filter(link => link.to !== "/student-placement-drives" && link.to !== "/student-applications")
        : resolvedAudience === "finalYear"
            ? links
            : links.filter(link => link.to === "/dashboard" || link.to === "/student-profile" || link.to === "/study-planner" || link.to === "/aptitude-preparation" || link.to === "/student/notifications");

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    return <aside className="p360-student-sidebar" aria-label="Student navigation">
        <Link to="/dashboard" className="p360-student-brand">Placement<span>360</span><small>STUDENT PORTAL</small></Link>
        <p className="p360-student-sidebar-label">WORKSPACE</p>
        <nav>{visibleLinks.map(link => <Link key={link.to} to={link.to} className={location.pathname === link.to ? "active" : ""} aria-current={location.pathname === link.to ? "page" : undefined}><span aria-hidden="true">{link.icon}</span>{link.label}</Link>)}</nav>
        <div className="p360-student-sidebar-bottom"><div><b>Need help?</b><p>Prepare smarter with Placement 360.</p></div><button onClick={logout}>↪ Log out</button></div>
    </aside>;
}
