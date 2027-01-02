import PlacementOfficerDashboard from "./pages/PlacementOfficerDashboard";
import AIInterview from "./pages/AIInterview";
import { useLayoutEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Landing from "./Landing";
import Login from "./pages/Login";
import InterviewSession from "./pages/InterviewSession";
import VoiceInterviewSession from "./pages/VoiceInterviewSession";
import InterviewResults from "./pages/InterviewResults";
import SkillGapAnalysis from "./pages/SkillGapAnalysis";
import LearningRoadmap from "./pages/LearningRoadmap";
import InterviewHistory from "./pages/InterviewHistory";
import StudentProfile from "./pages/StudentProfile";
import ProtectedRoute from "./components/ProtectedRoute";
import FinalYearStudentRoute from "./components/FinalYearStudentRoute";
import PublicRoute from "./components/PublicRoute";
import PlacementStudents from "./pages/PlacementStudents";
import AdminUsers from "./pages/AdminUsers";
import StudentPerformanceAnalytics from "./pages/StudentPerformanceAnalytics";
import SetStudentPassword from "./pages/SetStudentPassword";
import FacultyManagement from "./pages/FacultyManagement";
import FacultyDashboard from "./pages/FacultyDashboard";
import PlacementDrives from "./pages/PlacementDrives";
import StudentPlacementDrives from "./pages/StudentPlacementDrives";
import MyApplications from "./pages/MyApplications";
import FacultyDriveAnnouncements from "./pages/FacultyDriveAnnouncements";
import StudentNotifications from "./pages/StudentNotifications";
import { ForgotPassword, ResetPassword } from "./pages/PasswordRecovery";
import TechNews from "./pages/TechNews";
import Skills from "./pages/Skills";
import StudyPlanner from "./pages/StudyPlanner";
import ResumeAnalyzerPage from "./pages/ResumeAnalyzerPage";
import StudentResumeGate from "./components/StudentResumeGate";
import CareerMentor from "./pages/CareerMentor";
import CareerIntelligence from "./pages/CareerIntelligence";
import CareerPlanner from "./pages/CareerPlanner";
import AptitudePreparation from "./pages/AptitudePreparation";

function App() {
    const { pathname } = useLocation();
    useLayoutEffect(() => { window.scrollTo(0, 0); }, [pathname]);

    return (
        <div className="p360-page-transition">
        <Routes>
            <Route path="/" element={<Landing />} />
            <Route element={<PublicRoute />}>
                <Route path="/login" element={<Login />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/set-password" element={<SetStudentPassword />} />
            </Route>
            <Route element={<ProtectedRoute />}>
                <Route element={<StudentResumeGate />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/student/notifications" element={<StudentNotifications />} />
                <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
                    <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
                    <Route path="/study-planner" element={<StudyPlanner />} />
                    <Route path="/aptitude-preparation" element={<AptitudePreparation />} />
                    <Route path="/career-mentor" element={<CareerMentor />} />
                    <Route path="/career-intelligence" element={<CareerIntelligence />} />
                    <Route path="/career-planner" element={<CareerPlanner />} />
                    <Route path="/student-placement-drives" element={<FinalYearStudentRoute><StudentPlacementDrives /></FinalYearStudentRoute>} />
                    <Route path="/student-applications" element={<MyApplications />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={["faculty"]} />}>
                    <Route path="/faculty-dashboard" element={<FacultyDashboard />} />
                    <Route path="/faculty/placement-announcements" element={<FacultyDriveAnnouncements />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={["student","faculty"]} />}>
                    <Route path="/news" element={<TechNews />} />
                </Route>
                <Route path="/ai-interview" element={<AIInterview />} />
                <Route path="/interview-session" element={<InterviewSession />} />
                <Route path="/voice-interview-session" element={<VoiceInterviewSession />} />
                <Route element={<ProtectedRoute allowedRoles={["placementOfficer", "admin"]} />}>
                    <Route path="/placement-users" element={<AdminUsers />} />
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
                    <Route path="/skills" element={<Skills />} />
                </Route>
            </Route>
        </Routes>
        </div>
    );
}
export default App;
