import { useState, useEffect } from "react";
import { apiGet } from "./api";

export default function Institution() {
  const [students, setStudents] = useState([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiGet("/institution/students")
      .then((d) => setStudents(d.students))
      .catch((e) => setMsg(e.message));
  }, []);

  const barColor = (a) => a >= 70 ? "#43a047" : a >= 40 ? "#fb8c00" : "#e53935";

  return (
    <div style={{ padding: "24px", fontFamily: "Arial, sans-serif", maxWidth: "800px", margin: "0 auto" }}>
      <h2 style={{ color: "#764ba2" }}>📊 Student Skill Analytics</h2>
      <p style={{ color: "#888", marginTop: 0 }}>
        All registered students, ranked by average verified skill level.
      </p>
      {msg && <p style={{ color: "#b71c1c" }}>{msg}</p>}
      {students.length === 0 && !msg && (
        <p style={{ color: "#888" }}>No students registered yet.</p>
      )}

      {students.map((s, rank) => (
        <div key={s.id} style={{
          background: "white", padding: "16px 20px", borderRadius: "12px",
          marginBottom: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
          display: "flex", alignItems: "center", gap: "16px",
        }}>
          <div style={{
            width: "42px", height: "42px", borderRadius: "50%", flexShrink: 0,
            background: rank === 0 ? "#ffd54f" : "#eee", color: "#555",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: "bold", fontSize: "17px",
          }}>{rank + 1}</div>

          <div style={{ width: "170px" }}>
            <b>{s.name}</b>
            <div style={{ color: "#aaa", fontSize: "12px" }}>{s.email}</div>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ background: "#eee", borderRadius: "6px", height: "12px", overflow: "hidden" }}>
              <div style={{
                width: s.avg_level + "%", height: "100%",
                background: barColor(s.avg_level), borderRadius: "6px",
              }} />
            </div>
            <div style={{ marginTop: "6px", display: "flex", flexWrap: "wrap", gap: "4px" }}>
              {s.skills.map((sk) => (
                <span key={sk.skill_name} style={{
                  background: "#f3e9fb", color: "#764ba2",
                  padding: "2px 8px", borderRadius: "10px", fontSize: "11px",
                }}>{sk.skill_name} {sk.level}%</span>
              ))}
              {s.skills.length === 0 && (
                <span style={{ color: "#bbb", fontSize: "12px" }}>No skills added yet</span>
              )}
            </div>
          </div>

          <div style={{ textAlign: "right", width: "90px", flexShrink: 0 }}>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: barColor(s.avg_level) }}>
              {s.avg_level}%
            </div>
            <div style={{ color: "#888", fontSize: "12px" }}>{s.skill_count} skills</div>
          </div>
        </div>
      ))}
    </div>
  );
}

