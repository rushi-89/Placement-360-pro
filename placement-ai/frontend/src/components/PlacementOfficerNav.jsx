import { Link, useLocation, useNavigate } from "react-router-dom";
import { Users } from "lucide-react";
import "./PlacementOfficerNav.css";

export default function PlacementOfficerNav() {
    const location = useLocation();
    const navigate = useNavigate();
    const currentUser = JSON.parse(localStorage.getItem("user") || "null");
    const isAdmin = currentUser?.role === "admin";
    const links = [
        { to: "/placement-dashboard", label: "Dashboard", icon: "▦" },
        { to: "/placement-students", label: "Manage Students", icon: "♙" },
        ...(isAdmin ? [{ to: "/admin-users", label: "Users", icon: <Users size={17} strokeWidth={2} /> }] : []),
        { to: "/placement-faculty", label: "Faculty", icon: "♧" },
        { to: "/placement-analytics", label: "Analytics", icon: "▥" },
        { to: "/placement-drives", label: "Placement Drives", icon: "↗" }
    ];

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    return (
        <aside className="placement-officer-sidebar shared-placement-nav" aria-label={isAdmin ? "Admin navigation" : "Placement officer navigation"}>
            <Link to="/placement-dashboard" className="placement-brand">
                <span className="brand-mark">P</span>
                <span className="placement-brand-copy">Placement<span className="brand-highlight">360</span><small>{isAdmin ? "ADMIN PORTAL" : "OFFICER PORTAL"}</small></span>
            </Link>

            <div className="placement-sidebar-divider" />
            <p className="placement-sidebar-label">WORKSPACE</p>
            <nav className="placement-nav-links">
                {links.map(link => {
                    const active = location.pathname === link.to;
                    return (
                        <Link
                            key={link.to}
                            className={`nav-link${active ? " active" : ""}`}
                            to={link.to}
                            aria-current={active ? "page" : undefined}
                        >
                            <span className="placement-nav-icon" aria-hidden="true">{link.icon}</span>
                            <span>{link.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="placement-sidebar-bottom">
                <div className="placement-sidebar-divider" />
                <button className="logout-button" onClick={handleLogout}>
                    <span className="placement-nav-icon" aria-hidden="true">↪</span>
                    <span>Log out</span>
                </button>
            </div>
        </aside>
    );
}
