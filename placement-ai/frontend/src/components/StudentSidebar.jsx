import { Link, useLocation, useNavigate } from "react-router-dom";
import "./StudentSidebar.css";

const links = [
    { to: "/dashboard", label: "Overview", icon: "⌂" },
    { to: "/student-profile", label: "My Profile", icon: "◎" },
    { to: "/ai-interview", label: "AI Mock Interview", icon: "✧" },
    { to: "/student-placement-drives", label: "Placement Drives", icon: "▤" },
    { to: "/interview-history", label: "Interview History", icon: "◷" },
    { to: "/news", label: "Tech News & Current Affairs", icon: "▤" }
];

export default function StudentSidebar({ audience = "finalYear" }) {
    const visibleLinks = audience === "earlyYear" ? links.filter(link => link.to !== "/student-placement-drives") : links;
    const location = useLocation();
    const navigate = useNavigate();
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
