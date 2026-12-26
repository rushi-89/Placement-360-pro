import { useState } from "react";
import EducationOrbit from "./components/EducationOrbit";
import { useNavigate } from "react-router-dom";
import { BrandLogo, Button } from "./components/ui";
import {
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  GraduationCap,
  Menu,
  Mic2,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  X,
} from "lucide-react";

import "./App.css";

const features = [
  {
    icon: Mic2,
    eyebrow: "PRACTICE",
    title: "Interview practice",
    description:
      "Build confidence with role-focused technical and HR interviews, then learn from structured feedback.",
  },
  {
    icon: TrendingUp,
    eyebrow: "MEASURE",
    title: "Progress tracking",
    description:
      "See how your interview scores change over time and understand where your preparation is improving.",
  },
  {
    icon: Target,
    eyebrow: "IMPROVE",
    title: "Skill gap analysis",
    description:
      "Identify strengths and missing skills so you can spend more time on what matters most.",
  },
  {
    icon: BookOpenCheck,
    eyebrow: "PLAN",
    title: "Learning plans",
    description:
      "Turn your improvement areas into a clear learning path with practical next steps.",
  },
];

const steps = [
  {
    number: "01",
    title: "Set up your profile",
    description: "Add your academic details, skills and the roles you want to pursue.",
  },
  {
    number: "02",
    title: "Practice with purpose",
    description: "Take AI-assisted mock interviews built around your preparation goals.",
  },
  {
    number: "03",
    title: "Understand your progress",
    description: "Review clear feedback, performance trends and skill gaps.",
  },
  {
    number: "04",
    title: "Keep moving forward",
    description: "Follow your roadmap and make each practice session count.",
  },
];

const navItems = [
  ["Home", "#home"],
  ["Features", "#features"],
  ["How it works", "#how-it-works"],
  ["About", "#about"],
];

function Brand({ onClick }) {
  return (
    <BrandLogo
      href="#home"
      onClick={onClick}
      className="landing-brand"
      markClassName="landing-brand-mark"
      nameClassName="landing-brand-name"
      iconSize={23}
    />
  );
}

function Navbar({ onLogin }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="landing-header">
      <nav className="landing-navbar" aria-label="Main navigation">
        <Brand onClick={closeMenu} />

        <div className="landing-nav-links">
          {navItems.map(([label, href]) => (
            <a href={href} key={href}>
              {label}
            </a>
          ))}
        </div>

        <div className="landing-nav-actions">
          <Button variant="ghost" size="sm" className="landing-login-link" onClick={onLogin}>
            Log in
          </Button>
          <Button variant="primary" className="landing-button landing-button-primary landing-nav-cta" endIcon={<ArrowRight size={16} />} onClick={onLogin}>
            Get started
          </Button>
        </div>

        <button
          className="landing-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {menuOpen && (
        <div className="landing-mobile-menu" id="landing-mobile-menu">
          {navItems.map(([label, href]) => (
            <a href={href} key={href} onClick={closeMenu}>
              {label} <ChevronRight size={16} />
            </a>
          ))}
          <Button variant="primary" className="landing-button landing-button-primary" endIcon={<ArrowRight size={16} />} onClick={onLogin}>
            Get started
          </Button>
        </div>
      )}
    </header>
  );
}

function DashboardPreview() {
  const preparationStages = [
    { number: "01", title: "Know where you stand", detail: "Understand your current strengths and areas to develop.", icon: Target },
    { number: "02", title: "Practice with direction", detail: "Prepare for interviews with focused, role-relevant practice.", icon: Mic2 },
    { number: "03", title: "Build steady progress", detail: "Use feedback and a clear learning plan to keep improving.", icon: TrendingUp },
  ];

  return (
    <aside className="landing-preparation-panel" aria-label="How Placement 360 supports your preparation">
      <div className="landing-preparation-panel-heading">
        <span className="landing-preparation-label">YOUR PREPARATION, MADE CLEAR</span>
        <h2>A practical path to your next opportunity.</h2>
        <p>Know what to work on, practise with purpose and keep moving forward.</p>
      </div>
      <div className="landing-preparation-stages">
        {preparationStages.map(({ number, title, detail, icon: Icon }) => (
          <article className="landing-preparation-stage" key={number}>
            <span className="landing-preparation-stage-number">{number}</span>
            <span className="landing-preparation-stage-icon"><Icon size={19} strokeWidth={1.8} /></span>
            <div className="landing-preparation-stage-copy">
              <h3>{title}</h3>
              <p>{detail}</p>
            </div>
            <Check className="landing-preparation-stage-check" size={17} />
          </article>
        ))}
      </div>
      <div className="landing-preparation-note">
        <GraduationCap size={20} />
        <p><strong>Your effort makes the difference.</strong><span>Every focused step brings you closer to your goals.</span></p>
      </div>
    </aside>
  );
}

function SectionHeading({ eyebrow, title, highlight, description }) {
  return (
    <div className="landing-section-heading">
      <span className="landing-eyebrow">{eyebrow}</span>
      <h2>{title} <span>{highlight}</span></h2>
      <p>{description}</p>
    </div>
  );
}

function FeatureCard({ feature, index }) {
  const Icon = feature.icon;
  return (
    <article className="landing-feature-card">
      <div className="landing-feature-card-top">
        <span className={`landing-feature-icon landing-feature-icon-${index + 1}`}><Icon size={21} /></span>
        <span className="landing-feature-index">0{index + 1}</span>
      </div>
      <span className="landing-feature-eyebrow">{feature.eyebrow}</span>
      <h3>{feature.title}</h3>
      <p>{feature.description}</p>
      <a href="#how-it-works" className="landing-text-link">Explore the process <ArrowRight size={15} /></a>
    </article>
  );
}

function Landing() {
  const navigate = useNavigate();
  const goToLogin = () => navigate("/login");

  return (
    <div className="landing-page">
      <Navbar onLogin={goToLogin} />

      <main>
        <section className="landing-hero" id="home">
          <div className="landing-hero-copy">
            <div className="landing-hero-badge">PLACEMENT PREPARATION, WITH A CLEAR PLAN</div>
            <h1>Your next opportunity<br /><span>starts with preparation.</span></h1>
            <p className="landing-hero-description">
              Make placement preparation more focused with AI mock interviews,
              actionable performance insights and personalized learning roadmaps.
            </p>
            <div className="landing-hero-actions">
              <Button variant="primary" className="landing-button landing-button-primary landing-hero-cta" endIcon={<ArrowRight size={17} />} onClick={goToLogin}>
                Start your journey
              </Button>
              <a href="#features" className="landing-button landing-button-secondary">
                Explore features <ChevronRight size={17} />
              </a>
            </div>
            <div className="landing-hero-assurance"><ShieldCheck size={17} /> Practical support for every step of your placement journey.</div>
          </div>

          <div className="landing-orbit-overlay" aria-hidden="true"><EducationOrbit /></div>
          <div className="landing-hero-decoration landing-hero-decoration-one" />
          <div className="landing-hero-decoration landing-hero-decoration-two" />
        </section>

        <section className="landing-trust-strip" aria-label="Platform highlights">
          <div><BrainCircuit size={18} /><span>Guided preparation</span></div>
          <i />
          <div><Target size={18} /><span>Clear learning goals</span></div>
          <i />
          <div><BriefcaseBusiness size={18} /><span>Interview practice</span></div>
          <i />
          <div><Users size={18} /><span>Made for students</span></div>
        </section>

        <section className="landing-section landing-features" id="features">
          <SectionHeading
            eyebrow="A COMPLETE PREPARATION SPACE"
            title="Prepare for what"
            highlight="comes next."
            description="A focused space to practise, track your development and prepare for opportunities with confidence."
          />
          <div className="landing-feature-grid">
            {features.map((feature, index) => <FeatureCard feature={feature} index={index} key={feature.title} />)}
          </div>
        </section>

        <section className="landing-process-section" id="how-it-works">
          <div className="landing-process-inner">
            <div className="landing-process-intro">
              <span className="landing-eyebrow">A SIMPLE, GUIDED FLOW</span>
              <h2>Make progress,<br /><span>one step at a time.</span></h2>
              <p>A good preparation routine is built one step at a time. Use clear feedback and practical next steps to keep improving.</p>
              <Button variant="outline" className="landing-button landing-button-outline" endIcon={<ArrowRight size={16} />} onClick={goToLogin}>Begin preparing</Button>
            </div>
            <div className="landing-steps-list">
              {steps.map((step) => (
                <article className="landing-step" key={step.number}>
                  <span className="landing-step-number">{step.number}</span>
                  <div><h3>{step.title}</h3><p>{step.description}</p></div>
                  <ChevronRight className="landing-step-chevron" size={19} />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-cta-section" id="about">
          <div className="landing-cta-glow" />
          <div className="landing-cta-content">
            <span className="landing-cta-kicker"><GraduationCap size={16} /> YOUR NEXT STEP STARTS HERE</span>
            <h2>Be ready when <span>opportunity comes.</span></h2>
            <p>Your future is shaped by the work you put in today. Start preparing with focus and make each step count.</p>
          </div>
          <Button variant="light" className="landing-button landing-button-white" endIcon={<ArrowRight size={17} />} onClick={goToLogin}>Get started</Button>
        </section>
      </main>

      <footer className="landing-footer">
        <Brand />
        <p>A clearer way to prepare for your next opportunity.</p>
        <span>© {new Date().getFullYear()} Placement 360. All rights reserved.</span>
      </footer>
    </div>
  );
}

export default Landing;
