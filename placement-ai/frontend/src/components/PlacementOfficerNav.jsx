import { Link, useLocation, useNavigate } from "react-router-dom";
import "./PlacementOfficerNav.css";

const links = [
    { to: "/placement-dashboard", label: "Dashboard" },
    { to: "/placement-students", label: "Manage Students" },
    { to: "/placement-faculty", label: "Faculty" },
    { to: "/placement-analytics", label: "Analytics" },
    { to: "/placement-drives", label: "Placement Drives" }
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
        <nav className="placement-nav shared-placement-nav">
            <Link to="/placement-dashboard" className="placement-brand">
                <span className="brand-mark">P</span>
                <span>Placement<span className="brand-highlight">360</span><small>OFFICER PORTAL</small></span>
            </Link>
            <div className="placement-nav-links">
                {links.map(link => (
                    <Link
                        key={link.to}
                        className={`nav-link${location.pathname === link.to ? " active" : ""}`}
                        to={link.to}
                        aria-current={location.pathname === link.to ? "page" : undefined}
                    >
                        {link.label}
                    </Link>
                ))}
            </div>
            <button className="logout-button" onClick={handleLogout}>Log out <span>↗</span></button>
        </nav>
    );
}
