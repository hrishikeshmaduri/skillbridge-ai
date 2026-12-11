import { useState, useEffect } from "react";
import Auth from "./Auth";
import Skills from "./Skills";
import Industry from "./Industry";
import Matches from "./Matches";
import { getUser, clearUser, apiGet, apiPost } from "./api";

function StatCard({ icon, value, label, color }) {
  return (
    <div style={{
      background: "white", borderRadius: "14px", padding: "22px 28px",
      boxShadow: "0 2px 10px rgba(0,0,0,0.07)", textAlign: "center", minWidth: "150px",
    }}>
      <div style={{ fontSize: "34px" }}>{icon}</div>
      <div style={{ fontSize: "32px", fontWeight: "bold", color: color }}>{value}</div>
      <div style={{ color: "#888", fontSize: "14px" }}>{label}</div>
    </div>
  );
}

function StudentHome({ name }) {
  const [skills, setSkills] = useState([]);
  const [opportunityCount, setOpportunityCount] = useState(0);

  useEffect(() => {
    apiGet("/skills").then(setSkills).catch(() => {});
    apiGet("/opportunities").then((data) => setOpportunityCount(data.length)).catch(() => {});
  }, []);

  const avg = skills.length > 0
    ? Math.round(skills.reduce((sum, s) => sum + s.level, 0) / skills.length)
    : 0;
  return (
    <div style={{ padding: "36px", maxWidth: "900px", margin: "0 auto" }}>
      <h1 style={{ color: "#764ba2", marginBottom: "4px" }}>Welcome back, {name}! 👋</h1>
      <p style={{ color: "#888", marginTop: 0 }}>Your skill journey at a glance.</p>

      <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", margin: "24px 0" }}>
        <StatCard icon="🎯" value={skills.length} label="Skills Added" color="#764ba2" />
        <StatCard icon="📈" value={avg + "%"} label="Average Level" color="#43a047" />
        <StatCard icon="💼" value={opportunityCount} label="Open Opportunities" color="#fb8c00" />
      </div>

      <div style={{ background: "white", borderRadius: "14px", padding: "24px", boxShadow: "0 2px 10px rgba(0,0,0,0.07)" }}>
        <h3 style={{ color: "#764ba2", margin: "0 0 12px 0" }}>Top Skills</h3>
        {skills.length === 0 ? (
          <p style={{ color: "#888" }}>No skills yet — go to My Skills and add some! 🎯</p>
        ) : (
          skills.slice(0, 5).map((s) => (
            <div key={s.skill_name} style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
              <div style={{ width: "160px", fontWeight: "bold" }}>{s.skill_name}</div>
              <div style={{ flex: 1, background: "#eee", borderRadius: "6px", height: "12px", overflow: "hidden" }}>
                <div style={{ width: s.level + "%", height: "100%", background: "#764ba2", borderRadius: "6px" }} />
              </div>
              <div style={{ width: "44px", textAlign: "right", fontWeight: "bold" }}>{s.level}%</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Dashboard({ onLogout }) {
  const user = getUser();
  const [tab, setTab] = useState("home");
  const roleNames = {
    student: "Student",
    company: "Company",
  };

  const linkStyle = (active) => ({
    padding: "10px 18px", borderRadius: "8px", cursor: "pointer",
    background: active ? "rgba(255,255,255,0.2)" : "transparent",
    fontWeight: active ? "bold" : "normal",
    border: "none", color: "white", fontSize: "15px",
  });

  const studentTabs = [
    { id: "home", label: "Home" },
    { id: "skills", label: "My Skills" },
    { id: "matches", label: "💼 Opportunities" },
  ];
  const companyTabs = [
    { id: "home", label: "Home" },
    { id: "post", label: "Post Opportunity" },
  ];
  const tabs = user.role === "student" ? studentTabs
    : user.role === "company" ? companyTabs
    : [{ id: "home", label: "Home" }];

  return (
    <div style={{ minHeight: "100vh", fontFamily: "Arial, sans-serif", background: "#f4f5f7" }}>
      <div style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", color: "white",
        padding: "14px 32px", display: "flex", justifyContent: "space-between", alignItems: "center",
        boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
      }}>
        <h2 style={{ margin: 0 }}>🌉 SkillBridge Portal</h2>
        <div style={{ display: "flex", gap: "8px" }}>
          {tabs.map((t) => (
            <button key={t.id} style={linkStyle(tab === t.id)} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <span>{user.name} ({roleNames[user.role] || user.role})</span>
          <button onClick={onLogout} style={{
            padding: "8px 16px", borderRadius: "8px", border: "none",
            cursor: "pointer", fontWeight: "bold",
          }}>Logout</button>
        </div>
      </div>

      {tab === "home" && user.role === "student" && <StudentHome name={user.name} />}
      {tab === "home" && user.role === "company" && (
        <div style={{ padding: "40px", textAlign: "center" }}>
          <h1>Welcome, {user.name}! 🎉</h1>
          <p style={{ color: "#888" }}>Post opportunities for students to browse and apply to.</p>
        </div>
      )}
      {tab === "skills" && user.role === "student" && <Skills />}
      {tab === "matches" && user.role === "student" && <Matches />}
      {tab === "post" && user.role === "company" && <Industry />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(getUser().role ? getUser() : null);
  const handleLogout = async () => {
    try { await apiPost("/logout"); } catch { /* Clear the local view even if the API is offline. */ }
    finally {
      clearUser();
      setUser(null);
    }
  };
  return user ? <Dashboard onLogout={handleLogout} /> : <Auth onLogin={setUser} />;
}

