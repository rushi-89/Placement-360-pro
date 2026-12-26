import PlacementOfficerDashboard from "./pages/PlacementOfficerDashboard";
import AIInterview from "./pages/AIInterview";
import { Routes, Route, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Landing from "./Landing";
import Login from "./pages/Login";
import InterviewSession from "./pages/InterviewSession";
import InterviewResults from "./pages/InterviewResults";
import SkillGapAnalysis from "./pages/SkillGapAnalysis";
import LearningRoadmap from "./pages/LearningRoadmap";
import InterviewHistory from "./pages/InterviewHistory";
import StudentProfile from "./pages/StudentProfile";
import ProtectedRoute from "./components/ProtectedRoute";
import FinalYearStudentRoute from "./components/FinalYearStudentRoute";
import PublicRoute from "./components/PublicRoute";
import PlacementStudents from "./pages/PlacementStudents";
import StudentPerformanceAnalytics from "./pages/StudentPerformanceAnalytics";
import SetStudentPassword from "./pages/SetStudentPassword";
import FacultyManagement from "./pages/FacultyManagement";
import FacultyDashboard from "./pages/FacultyDashboard";
import PlacementDrives from "./pages/PlacementDrives";
import StudentPlacementDrives from "./pages/StudentPlacementDrives";
import { ForgotPassword, ResetPassword } from "./pages/PasswordRecovery";
import TechNews from "./pages/TechNews";

function App() {
    const location = useLocation();

    return (
        <div className="p360-page-transition" key={location.pathname}>
        <Routes>
            <Route path="/" element={<Landing />} />
            <Route element={<PublicRoute />}>
                <Route path="/login" element={<Login />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/set-password" element={<SetStudentPassword />} />
            </Route>
            <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
                    <Route path="/student-placement-drives" element={<FinalYearStudentRoute><StudentPlacementDrives /></FinalYearStudentRoute>} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={["faculty"]} />}>
                    <Route path="/faculty-dashboard" element={<FacultyDashboard />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={["student","faculty"]} />}>
                    <Route path="/news" element={<TechNews />} />
                </Route>
                <Route path="/ai-interview" element={<AIInterview />} />
                <Route path="/interview-session" element={<InterviewSession />} />
                <Route element={<ProtectedRoute allowedRoles={["placementOfficer", "admin"]} />}>
                    <Route path="/placement-analytics" element={<StudentPerformanceAnalytics />} />
                    <Route path="/placement-dashboard" element={<PlacementOfficerDashboard />} />
                    <Route path="/placement-students" element={<PlacementStudents />} />
                    <Route path="/placement-faculty" element={<FacultyManagement />} />
                    <Route path="/placement-drives" element={<PlacementDrives />} />
                </Route>
                <Route path="/interview-results/:interviewId" element={<InterviewResults />} />
                <Route path="/skill-gap-analysis/:interviewId" element={<SkillGapAnalysis />} />
                <Route path="/learning-roadmap/:interviewId" element={<LearningRoadmap />} />
                <Route path="/interview-history" element={<InterviewHistory />} />
                <Route path="/student-profile" element={<StudentProfile />} />
            </Route>
        </Routes>
        </div>
    );
}
export default App;
