import { useState, useEffect } from "react";
import Quiz from "./Quiz";
import { apiPost, apiGet } from "./api";

const SKILL_SUGGESTIONS = [
  "Python", "SQL", "Java", "C++", "JavaScript", "React", "Machine Learning",
  "Data Structures", "Algorithms", "Web Development", "Cloud Computing",
  "Cybersecurity", "Communication", "Teamwork", "Problem Solving",
  "Data Science", "Docker", "Git", "Excel", "Power BI",
];

const COLORS = ["#e53935", "#fb8c00", "#fdd835", "#7cb342", "#43a047"];
const QUIZ_SKILLS = new Set(["python", "sql", "javascript"]);

export default function Skills() {
  const [skills, setSkills] = useState([]);
  const [name, setName] = useState("");
  const [level, setLevel] = useState(60);
  const [msg, setMsg] = useState("");
  const [quizSkill, setQuizSkill] = useState(null);

  const load = async () => {
    try {
      setSkills(await apiGet("/skills"));
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => { load(); }, []);

  const addSkill = async (skillName) => {
    if (!skillName) return;
    try {
      await apiPost("/skills", { skill_name: skillName, level: Number(level) });
      setName("");
      setMsg("");
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (
    <div style={{ fontFamily: "Arial, sans-serif", padding: "24px" }}>
      <h2 style={{ color: "#764ba2" }}>My Skills 🎯</h2>

      {msg && <p style={{ color: "#b71c1c" }}>{msg}</p>}

      <div style={{ background: "white", padding: "20px", borderRadius: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <input
            list="skills-list"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Type a skill name..."
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ccc", flex: "1", minWidth: "200px" }}
          />
          <datalist id="skills-list">
            {SKILL_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
          </datalist>
          <label>Level: <b>{level}%</b></label>
          <input type="range" min="0" max="100" value={level}
                 onChange={(e) => setLevel(e.target.value)} style={{ width: "150px" }} />
          <button onClick={() => addSkill(name)} style={{
            padding: "10px 20px", borderRadius: "8px", border: "none",
            background: "#764ba2", color: "white", fontWeight: "bold", cursor: "pointer",
          }}>+ Add Skill</button>
        </div>
      </div>

      {skills.length === 0 ? (
        <p style={{ marginTop: "24px", color: "#888" }}>
          No skills yet. Add your first skill above! 👆
        </p>
      ) : (
        <div style={{ marginTop: "24px" }}>
          {skills.map((s, i) => (
            <div key={s.skill_name} style={{
              background: "white", padding: "14px 18px", borderRadius: "10px",
              marginBottom: "10px", boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
              display: "flex", alignItems: "center", gap: "14px",
            }}>
              <div style={{ width: "160px", fontWeight: "bold" }}>{s.skill_name}</div>
              <div style={{ flex: 1, background: "#eee", borderRadius: "6px", height: "14px", overflow: "hidden" }}>
                <div style={{
                  width: s.level + "%", height: "100%",
                  background: COLORS[Math.min(Math.floor(s.level / 20), 4)],
                  borderRadius: "6px", transition: "width 0.4s",
                }} />
              </div>
              <div style={{ width: "50px", textAlign: "right", fontWeight: "bold" }}>{s.level}%</div>
              <button disabled={!QUIZ_SKILLS.has(s.skill_name.toLowerCase())} onClick={() => setQuizSkill(s.skill_name)} style={{
                background: "#e8f5e9", color: "#2e7d32", border: "none",
                borderRadius: "6px", padding: "6px 10px", cursor: "pointer", fontWeight: "bold",
                opacity: QUIZ_SKILLS.has(s.skill_name.toLowerCase()) ? 1 : 0.5,
              }}>{QUIZ_SKILLS.has(s.skill_name.toLowerCase()) ? "📝 Quiz" : "Quiz unavailable"}</button>
            </div>
          ))}
        </div>
      )}

      {quizSkill && (
        <Quiz
          skillName={quizSkill}
          onCancel={() => setQuizSkill(null)}
          onDone={() => { setQuizSkill(null); load(); }}
        />
      )}
    </div>
  );
}

