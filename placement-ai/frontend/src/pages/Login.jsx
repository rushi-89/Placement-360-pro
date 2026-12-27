import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Mic2,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  ArrowRight,
} from "lucide-react";

import { Alert, Button, Card, InfoItem, SelectField, TextField } from "../components/ui";
import { AuthLayout } from "../components/layout";
import { apiRequest } from "../services/api";
import "./Login.css";

const roleOptions = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "placementOfficer", label: "Placement Officer" },
];

function LoginIntro() {
  return (
    <div className="auth-intro">
      <span className="auth-eyebrow"><Sparkles size={14} aria-hidden="true" /> YOUR NEXT STEP STARTS HERE</span>
      <h1>Make every step count.<span>Build your career with confidence.</span></h1>
      <p className="auth-intro-description">
        Your placement preparation, progress and opportunities come together
        in one focused workspace.
      </p>

      <div className="auth-benefits" aria-label="Placement 360 features">
        <InfoItem icon={Mic2} title="Practice with purpose" description="Prepare with structured mock interviews." />
        <InfoItem icon={Target} title="Know where you stand" description="Understand your skills and progress." />
        <InfoItem icon={BookOpenCheck} title="Keep improving" description="Follow a learning path built around your goals." />
      </div>

      <div className="auth-note"><ShieldCheck size={17} aria-hidden="true" /><span>A dedicated workspace for your placement journey.</span></div>
    </div>
  );
}

function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (data.user.role !== role) {
        throw new Error("Your account does not belong to the selected role.");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      if (data.user.role === "faculty") {
        navigate("/faculty-dashboard", { replace: true });
      } else if (data.user.role === "placementOfficer" || data.user.role === "admin") {
        navigate("/placement-dashboard", { replace: true });
      } else if (data.user.role === "student") {
        // Resolve mandatory resume onboarding before routing the student into
        // the dashboard. StudentResumeGate still verifies eligibility on
        // every protected entry, and interview APIs enforce it server-side.
        try {
          const resumeStatus = await apiRequest("/students/me/resumes", {
            redirectOn401: false,
          });

          const currentUser = {
            ...data.user,
            skills: resumeStatus.studentSkills || data.user.skills || [],
            resumeSkills: resumeStatus.resumeSkills || [],
            activeResumeId: resumeStatus.activeResume?._id || null,
          };
          localStorage.setItem("user", JSON.stringify(currentUser));

          if (resumeStatus.requirement?.required && !resumeStatus.requirement?.completed) {
            navigate("/resume-analyzer", {
              replace: true,
              state: { resumeRequired: true },
            });
          } else {
            navigate("/dashboard", { replace: true });
          }
        } catch (resumeCheckError) {
          // Don't let a temporary verification failure silently skip the
          // mandatory step. The protected route gate will retry/show details.
          navigate("/resume-analyzer", {
            replace: true,
            state: {
              resumeRequired: true,
              resumeCheckFailed: true,
              resumeCheckMessage: resumeCheckError.message || "Unable to verify resume requirement.",
            },
          });
        }
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (loginError) {
      setError(loginError.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const passwordToggle = (
    <button
      className="auth-password-toggle"
      type="button"
      onClick={() => setShowPassword((visible) => !visible)}
      aria-label={showPassword ? "Hide password" : "Show password"}
      aria-pressed={showPassword}
    >
      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  return (
    <AuthLayout intro={<LoginIntro />}>
      <div className="auth-card-wrap">
        <Card as="section" className="auth-card" aria-labelledby="auth-title">
          <div className="auth-card-heading">
            <span className="auth-card-icon"><UserRound size={20} aria-hidden="true" /></span>
            <span className="auth-card-kicker">WELCOME TO PLACEMENT 360</span>
            <h2 id="auth-title">Welcome back</h2>
            <p>Sign in to continue to your workspace.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <SelectField
              id="role"
              label="Sign in as"
              leadingIcon={<UserRound size={18} />}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              autoComplete="off"
              name="role"
            >
              {roleOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </SelectField>

            <TextField
              id="email"
              label="Email address"
              type="email"
              name="email"
              placeholder="you@example.com"
              leadingIcon={<Mail size={18} />}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />

            <TextField
              id="password"
              label="Password"
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Enter your password"
              leadingIcon={<LockKeyhole size={18} />}
              trailing={passwordToggle}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />

            {role === "student" ? (
              <div className="auth-forgot-password">
                <Link to="/forgot-password">Forgot password?</Link>
              </div>
            ) : null}

            {error ? <Alert variant="error">{error}</Alert> : null}

            <Button
              type="submit"
              block
              size="lg"
              loading={loading}
              endIcon={!loading ? <ArrowRight size={17} /> : undefined}
              className="auth-submit"
            >
              {loading ? "Signing in..." : "Sign in to your account"}
            </Button>
          </form>

          <div className="auth-card-footer">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Your account access is based on the role you select.</span>
          </div>
        </Card>
        <p className="auth-support-copy">Need access? Contact your institution's placement administrator.</p>
      </div>
    </AuthLayout>
  );
}

export default Login;
