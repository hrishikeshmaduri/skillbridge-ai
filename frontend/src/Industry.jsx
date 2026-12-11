import { useState, useEffect } from "react";
import { apiPost, apiGet } from "./api";

export default function Industry() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState("");
  const [posted, setPosted] = useState([]);
  const [msg, setMsg] = useState("");

  const load = async () => {
    try {
      setPosted(await apiGet("/opportunities"));
    } catch (e) { setMsg(e.message); }
  };
  useEffect(() => { load(); }, []);

  const post = async () => {
    const skillList = skills.split(",").map(s => s.trim()).filter(Boolean);
    if (!title || skillList.length === 0) {
      setMsg("Need a title and at least one skill (comma-separated)!");
      return;
    }
    try {
      await apiPost("/opportunities", {
        title, description, required_skills: skillList.join(", "),
      });
      setTitle(""); setDescription(""); setSkills(""); setMsg("");
      load();
    } catch (e) { setMsg(e.message); }
  };

  return (
    <div style={{ padding: "24px", fontFamily: "Arial, sans-serif", maxWidth: "700px", margin: "0 auto" }}>
      <h2 style={{ color: "#764ba2" }}>Post an Opportunity 🏢</h2>
      {msg && <p style={{ color: "#b71c1c" }}>{msg}</p>}

      <div style={{ background: "white", padding: "20px", borderRadius: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)}
               placeholder="Job/Internship title (e.g. ML Intern)"
               style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "1px solid #ccc", boxSizing: "border-box" }} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder="Description..."
                  rows={3}
                  style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "1px solid #ccc", boxSizing: "border-box" }} />
        <input value={skills} onChange={(e) => setSkills(e.target.value)}
               placeholder="Required skills, comma-separated (e.g. Python, Machine Learning, SQL)"
               style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "1px solid #ccc", boxSizing: "border-box" }} />
        <button onClick={post} style={{
          padding: "12px 24px", borderRadius: "8px", border: "none",
          background: "#764ba2", color: "white", fontWeight: "bold", cursor: "pointer",
        }}>🚀 Post Opportunity</button>
      </div>

      <h3 style={{ color: "#764ba2", marginTop: "28px" }}>All Opportunities</h3>
      {posted.map((o) => (
        <div key={o.id} style={{ background: "white", padding: "16px", borderRadius: "10px", marginBottom: "10px", boxShadow: "0 2px 6px rgba(0,0,0,0.06)" }}>
          <b style={{ fontSize: "17px" }}>{o.title}</b>
          <span style={{ color: "#888", marginLeft: "10px" }}>— {o.company}</span>
          <p style={{ margin: "6px 0", color: "#555" }}>{o.description}</p>
          <div>
            {(Array.isArray(o.required_skills) ? o.required_skills : String(o.required_skills || "").split(",").map((s) => s.trim()).filter(Boolean)).map((s) => (
              <span key={s} style={{
                display: "inline-block", background: "#f3e9fb", color: "#764ba2",
                padding: "4px 10px", borderRadius: "12px", fontSize: "13px", marginRight: "6px",
              }}>{s}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

