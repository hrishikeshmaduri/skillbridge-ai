import { useState } from "react";
import { apiPost, saveUser } from "./api";

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await apiPost("/register", { email, password, role, name });
      }
      const data = await apiPost("/login", { email, password });
      saveUser(data);
      onLogin(data);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    margin: "4px 0 16px 0",
    border: "1px solid #ddd",
    borderRadius: "10px",
    boxSizing: "border-box",
    fontSize: "14px",
    background: "#f9f9fc",
    transition: "border-color 0.2s, box-shadow 0.2s",
    outline: "none",
  };

  const labelStyle = {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#764ba2",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      fontFamily: "'Segoe UI', Arial, sans-serif",
      background: "linear-gradient(-45deg, #667eea, #764ba2, #5b3fa8, #8e6bd9)",
      backgroundSize: "400% 400%",
      animation: "gradientShift 12s ease infinite",
    }}>
      <style>{`
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        input:focus {
          border-color: #764ba2 !important;
          box-shadow: 0 0 0 3px rgba(118, 75, 162, 0.15) !important;
          background: white !important;
        }
      `}</style>

            <h1 style={{
        color: "white", marginBottom: "30px", fontSize: "38px",
        letterSpacing: "-0.5px",
      }}>
        SkillBridge Portal
      </h1>

      <div style={{
        background: "rgba(255,255,255,0.15)", color: "white",
        padding: "6px 18px", borderRadius: "20px", fontSize: "12px",
        fontWeight: "bold", letterSpacing: "1px", marginBottom: "36px",
        border: "1px solid rgba(255,255,255,0.25)",
      }}>
        🎓 LEARN · BUILD · CONNECT
      </div>

      <div style={{
        background: "rgba(255,255,255,0.97)",
        padding: "40px 38px",
        borderRadius: "20px",
        width: "400px",
        color: "#333",
        boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
        backdropFilter: "blur(20px)",
        borderTop: "4px solid #764ba2",
      }}>
        <h2 style={{ margin: "0 0 24px 0", color: "#2d2350" }}>
          {mode === "login" ? "👋 Welcome back" : "🚀 Join SkillBridge"}
        </h2>

        {error && (
          <p style={{ background: "#fdecea", color: "#b71c1c", padding: "10px 12px", borderRadius: "10px", fontSize: "13px" }}>
            ⚠️ {error}
          </p>
        )}

        <form onSubmit={submit}>
          {mode === "register" && (
            <>
              <label style={labelStyle}>Full Name</label>
              <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Mohan Kumar" required />
              <label style={labelStyle}>I am a...</label>
              <select style={inputStyle} value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="student">🎓 Student</option>
                <option value="faculty">🧑‍🏫 Faculty</option>
                <option value="company">🏢 Industry / Company</option>
              </select>
            </>
          )}
          <label style={labelStyle}>Email</label>
          <input style={inputStyle} type="email" value={email}
                 onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
          <label style={labelStyle}>Password</label>
          <input style={inputStyle} type="password" value={password}
                 onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          <button disabled={loading} style={{
            width: "100%", padding: "14px", borderRadius: "10px",
            border: "none", background: "linear-gradient(135deg, #667eea, #764ba2)",
            color: "white", fontSize: "16px", fontWeight: "bold",
            cursor: "pointer", marginTop: "6px",
            boxShadow: "0 6px 20px rgba(118, 75, 162, 0.4)",
            transition: "transform 0.15s",
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
          onMouseOut={(e) => (e.currentTarget.style.transform = "translateY(0)")}>
            {loading ? "⏳ Please wait..." : mode === "login" ? "Login  →" : "Create Account  🚀"}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "20px", fontSize: "14px", color: "#666" }}>
          {mode === "login" ? "New here?" : "Already have an account?"}{" "}
          <b style={{ color: "#764ba2", cursor: "pointer" }}
             onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            {mode === "login" ? "Create account" : "Login"}
          </b>
        </p>
      </div>

      <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px", marginTop: "28px" }}>
        Smart India Hackathon 2026 • Team SkillBridge
      </p>
    </div>
  );
}

