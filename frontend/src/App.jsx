import { useEffect, useState } from "react";
import "./App.css";
import Auth from "./Auth";
import Skills from "./Skills";
import Industry from "./Industry";
import Matches from "./Matches";
import Institution from "./Institution";
import CareerPlan from "./CareerPlan";
import Portfolio from "./Portfolio";
import Profile from "./Profile";
import Applications from "./Applications";
import CompanyApplicants from "./CompanyApplicants";
import Assessments from "./Assessments";
import { getUser, clearUser, apiGet, apiPost } from "./api";

const STUDENT_TABS = [
  ["home", "Overview"], ["skills", "Skills"], ["assessments", "Assessments"], ["career", "Career plan"],
  ["portfolio", "Portfolio"], ["opportunities", "Opportunities"], ["applications", "Applications"], ["profile", "Profile"],
];
const COMPANY_TABS = [["opportunities", "Post opportunities"], ["applicants", "Applicants"]];

function Dashboard({ user, onLogout }) {
  const [tab, setTab] = useState(() => user.role === "faculty" ? "faculty" : user.role === "company" ? "opportunities" : "home");
  const [overview, setOverview] = useState({ skills: [], opportunities: 0 });
  useEffect(() => {
    if (user.role === "student") Promise.all([apiGet("/skills"), apiGet("/opportunities")])
      .then(([skills, opportunities]) => setOverview({ skills, opportunities: opportunities.length }))
      .catch(() => {});
  }, [user.role]);

  const tabs = user.role === "student" ? STUDENT_TABS : user.role === "company" ? COMPANY_TABS : [["faculty", "Faculty workspace"]];
  const average = overview.skills.length ? Math.round(overview.skills.reduce((sum, row) => sum + Number(row.level || 0), 0) / overview.skills.length) : 0;
  const roleLabels = { student: "Student", faculty: "Faculty", company: "Industry" };
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#home" onClick={(e) => { e.preventDefault(); setTab("home"); }}>🌉 <span>SkillBridge</span></a>
      <nav className="main-nav" aria-label="Main navigation">{tabs.map(([id, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>)}</nav>
      <div className="account-menu"><span className="account-name">{user.name}<small>{roleLabels[user.role] || user.role}</small></span><button className="quiet-button" onClick={onLogout}>Log out</button></div>
    </header>

    {tab === "home" && user.role === "student" && <main className="page home-page"><section className="welcome-banner"><div><p className="eyebrow">YOUR LEARNING JOURNEY</p><h1>Welcome back, {user.name}</h1><p>Build evidence of your skills, understand your next steps, and connect with relevant opportunities.</p></div><button className="light-button" onClick={() => setTab("career")}>View career plan →</button></section>
      <div className="metric-grid"><Metric label="Skills in your profile" value={overview.skills.length} /><Metric label="Average skill level" value={`${average}%`} /><Metric label="Open opportunities" value={overview.opportunities} /></div>
      <section className="panel"><div className="section-heading"><div><h2>Current skill profile</h2><p className="muted">Quiz results replace self-reported levels for the same skill.</p></div><button className="text-button" onClick={() => setTab("skills")}>Manage skills →</button></div>
        {overview.skills.length === 0 ? <p className="empty-state">Add skills or take an assessment to start building your profile.</p> : <div className="skill-bars">{overview.skills.slice(0, 6).map((skill) => <div className="skill-bar-row" key={skill.id}><b>{skill.skill_name}</b><div className="progress-track"><span style={{ width: `${Math.max(0, Math.min(100, skill.level))}%` }} /></div><span>{skill.level}%</span></div>)}</div>}
      </section>
      <section className="panel"><h2>Progress loop</h2><div className="progress-loop"><span>Assess</span><i>→</i><span>Find skill gaps</span><i>→</i><span>Learn and build</span><i>→</i><span>Reassess</span></div></section>
    </main>}
    {tab === "skills" && user.role === "student" && <Skills />}
    {tab === "assessments" && user.role === "student" && <Assessments />}
    {tab === "career" && user.role === "student" && <CareerPlan />}
    {tab === "portfolio" && user.role === "student" && <Portfolio />}
    {tab === "opportunities" && user.role === "student" && <Matches />}
    {tab === "applications" && user.role === "student" && <Applications />}
    {tab === "profile" && user.role === "student" && <Profile />}
    {tab === "opportunities" && user.role === "company" && <Industry />}
    {tab === "applicants" && user.role === "company" && <CompanyApplicants />}
    {(tab === "faculty" || user.role === "faculty") && <Institution />}
  </div>;
}

function Metric({ label, value }) { return <article className="metric-card"><span>{label}</span><strong>{value}</strong></article>; }

export default function App() {
  const [user, setUser] = useState(() => { const saved = getUser(); return saved.role ? saved : null; });
  const handleLogout = async () => { try { await apiPost("/logout"); } catch { /* Clear the local view if the API is offline. */ } finally { clearUser(); setUser(null); } };
  return user ? <Dashboard user={user} onLogout={handleLogout} /> : <Auth onLogin={setUser} />;
}

