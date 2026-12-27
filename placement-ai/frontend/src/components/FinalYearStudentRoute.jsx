import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { StudentPageSkeleton } from "./SkeletonLoader";
import StudentSidebar from "./StudentSidebar";

const cachedFinalYear = () => {
    try {
        const info = JSON.parse(localStorage.getItem("user") || "{}").academicYearInfo;
        return info?.status === "current" && Number(info.yearOfStudy) === 4 ? true : null;
    } catch { return null; }
};

function FinalYearStudentRoute({ children }) {
    const [allowed, setAllowed] = useState(cachedFinalYear);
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
        return <><StudentSidebar /><StudentPageSkeleton /></>;
    }

    if (!allowed) {
        return <Navigate to="/dashboard" replace state={{ academicYearNotice: error || undefined }} />;
    }

    return children;
}

export default FinalYearStudentRoute;
