import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiRequest } from "../services/api";

function FinalYearStudentRoute({ children }) {
    const [allowed, setAllowed] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        apiRequest("/students/me/academic-year")
            .then(data => {
                if (active) setAllowed(
                    data.academicYear?.status === "current" &&
                    Number(data.academicYear?.yearOfStudy) === 4
                );
            })
            .catch(requestError => {
                if (active) {
                    setError(requestError.message || "Unable to verify your academic year.");
                    setAllowed(false);
                }
            });

        return () => { active = false; };
    }, []);

    if (allowed === null) {
        return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "#58727a", background: "#f4f7f7" }}>
            Verifying placement eligibility…
        </main>;
    }

    if (!allowed) {
        return <Navigate to="/dashboard" replace state={{ academicYearNotice: error || undefined }} />;
    }

    return children;
}

export default FinalYearStudentRoute;
