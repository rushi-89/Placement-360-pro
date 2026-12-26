import { Link, useLocation, useNavigate } from "react-router-dom";
import "./PlacementOfficerNav.css";

const links = [
    { to: "/placement-dashboard", label: "Dashboard", icon: "▦" },
    { to: "/placement-students", label: "Manage Students", icon: "♙" },
    { to: "/placement-faculty", label: "Faculty", icon: "♧" },
    { to: "/placement-analytics", label: "Analytics", icon: "▥" },
    { to: "/placement-drives", label: "Placement Drives", icon: "↗" }
];

export default function PlacementOfficerNav() {
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    return (
        <aside className="placement-officer-sidebar shared-placement-nav" aria-label="Placement officer navigation">
            <Link to="/placement-dashboard" className="placement-brand">
                <span className="brand-mark">P</span>
                <span className="placement-brand-copy">Placement<span className="brand-highlight">360</span><small>OFFICER PORTAL</small></span>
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
