import { Navigate } from "react-router-dom";
import StudentDashboardRouter from "./StudentDashboardRouter";
import PlacementOfficerDashboard from "./PlacementOfficerDashboard";

function Dashboard() {
    const user = JSON.parse(localStorage.getItem("user") || "null");

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (user.role === "student") {
        return <StudentDashboardRouter />;
    }

    if (user.role === "faculty") {
        return <Navigate to="/faculty-dashboard" replace />;
    }

    if (user.role === "placementOfficer" || user.role === "admin") {
        return <PlacementOfficerDashboard />;
    }

    return <Navigate to="/login" replace />;
}

export default Dashboard;
