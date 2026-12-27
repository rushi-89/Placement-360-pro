import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, BriefcaseBusiness, Code2, UserRound, History } from "lucide-react";
import StudentSidebar from "../components/StudentSidebar";
import TrainingSessions from "../components/TrainingSessions";
import { getDepartmentDisplayName } from "../constants/departments";
import "./EarlyYearDashboard.css";

const yearNames = {
    1: "First year",
    2: "Second year",
    3: "Third year"
};

function EarlyYearDashboard({ student, academicYear }) {
    const yearOfStudy = academicYear?.yearOfStudy;
    const firstName = student?.name?.trim().split(/\s+/)[0] || "Student";

    const actions = [
        {
            title: "AI Mock Interview",
            description: "Practise interview questions and build confidence at your own pace.",
            to: "/ai-interview",
            icon: Code2,
            label: "Start practising"
        },
        {
            title: "Interview History",
            description: "Review your completed and ongoing practice sessions.",
            to: "/interview-history",
            icon: History,
            label: "View history"
        },
        {
            title: "My Profile",
            description: "View the academic information currently recorded in Placement 360.",
            to: "/student-profile",
            icon: UserRound,
            label: "View profile"
        }
    ];

    return (
        <div className="early-year-layout">
            <StudentSidebar audience="earlyYear" />
            <main className="early-year-main">
                <header className="early-year-header">
                    <div>
                        <span className="early-year-eyebrow">STUDENT WORKSPACE</span>
                        <h1>{yearNames[yearOfStudy]} dashboard</h1>
                        <p>Your workspace is organised around your current stage of study.</p>
                    </div>
                    <span className="early-year-badge">YEAR {yearOfStudy}</span>
                </header>

                <section className="early-year-welcome">
                    <div>
                        <span>PLACEMENT 360 · {academicYear?.academicYear?.label || "CURRENT ACADEMIC YEAR"}</span>
                        <h2>Welcome back, {firstName}.</h2>
                        <p>
                            Build your academic and professional foundations step by step.
                            Your dashboard will grow with you as you progress through your degree.
                        </p>
                        <Link to="/student-profile" className="early-year-primary-link">
                            View my academic profile <ArrowRight size={16} />
                        </Link>
                    </div>
                    <div className="early-year-welcome-art" aria-hidden="true">
                        <BookOpen size={42} />
                    </div>
                </section>

                <section className="early-year-academic-card" aria-labelledby="early-year-academic-title">
                    <div className="early-year-section-heading">
                        <div>
                            <span>YOUR ACADEMIC RECORD</span>
                            <h2 id="early-year-academic-title">Academic overview</h2>
                        </div>
                    </div>
                    <div className="early-year-academic-grid">
                        <div>
                            <small>Current study year</small>
                            <strong>{yearNames[yearOfStudy] || "Not available"}</strong>
                        </div>
                        <div>
                            <small>Branch</small>
                            <strong>{student?.branch ? getDepartmentDisplayName(student.branch) : "Not available"}</strong>
                        </div>
                        <div>
                            <small>Graduation year</small>
                            <strong>{student?.graduationYear || "Not available"}</strong>
                        </div>
                        <div>
                            <small>Academic session</small>
                            <strong>{academicYear?.academicYear?.label || "Not available"}</strong>
                        </div>
                    </div>
                </section>

                <section className="early-year-actions" aria-labelledby="early-year-actions-title">
                    <div className="early-year-section-heading">
                        <div>
                            <span>AVAILABLE TOOLS</span>
                            <h2 id="early-year-actions-title">Continue building your skills</h2>
                        </div>
                        <p>Use the tools already available in your student portal.</p>
                    </div>
                    <div className="early-year-action-grid">
                        {actions.map(({ title, description, to, icon: Icon, label }) => (
                            <article className="early-year-action-card" key={to}>
                                <span className="early-year-action-icon"><Icon size={20} /></span>
                                <h3>{title}</h3>
                                <p>{description}</p>
                                <Link to={to}>{label} <ArrowRight size={15} /></Link>
                            </article>
                        ))}
                    </div>
                </section>
                <TrainingSessions />
                <footer className="early-year-footer">© 2026 Placement 360 · Student Workspace</footer>
            </main>
        </div>
    );
}

export default EarlyYearDashboard;
