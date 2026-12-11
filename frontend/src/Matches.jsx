import { useEffect, useState } from "react";
import { apiGet, apiPost } from "./api";

export default function Matches() {
  const [matches, setMatches] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState(null);
  const [appliedIds, setAppliedIds] = useState(new Set());

  useEffect(() => {
    Promise.all([apiGet("/matches"), apiGet("/applications").catch(() => [])])
      .then(([opportunities, applications]) => {
        setMatches(opportunities);
        setAppliedIds(new Set(applications.map((application) => application.opportunity_id)));
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, []);

  const apply = async (id) => {
    setMessage("");
    setApplyingId(id);
    try {
      await apiPost(`/apply/${id}`);
      setAppliedIds((current) => new Set(current).add(id));
      setMessage("Application submitted.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div style={{ padding: "24px", fontFamily: "Arial, sans-serif", maxWidth: "760px", margin: "0 auto" }}>
      <h2 style={{ color: "#764ba2" }}>Recommended Opportunities</h2>
      <p style={{ color: "#777", marginTop: 0 }}>
        Ranked by the average level of your required skills. Missing skills count as 0; your latest quiz score is used when available.
      </p>
      {message && <p role="status" style={{ color: message === "Application submitted." ? "#2e7d32" : "#b71c1c" }}>{message}</p>}
      {loading && <p style={{ color: "#888" }}>Finding your best matches...</p>}
      {!loading && matches.length === 0 && !message && <p style={{ color: "#888" }}>No opportunities posted yet.</p>}

      {matches.map((match) => (
        <div key={match.id} style={{ background: "white", padding: "18px", borderRadius: "12px", marginBottom: "14px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", alignItems: "flex-start" }}>
            <div>
              <b style={{ fontSize: "18px" }}>{match.title}</b>
              <span style={{ color: "#888", marginLeft: "8px" }}>— {match.company}</span>
            </div>
            <div style={{ minWidth: "88px", textAlign: "right" }}>
              <b style={{ fontSize: "22px", color: match.match_score >= 70 ? "#2e7d32" : match.match_score >= 40 ? "#ef6c00" : "#c62828" }}>{match.match_score}%</b>
              <div style={{ fontSize: "12px", color: "#888" }}>match</div>
            </div>
          </div>
          {match.description && <p style={{ margin: "8px 0", color: "#555" }}>{match.description}</p>}

          <div style={{ marginTop: "12px" }}>
            <b style={{ fontSize: "13px", color: "#555" }}>Skill breakdown</b>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "7px" }}>
              {match.breakdown.map((item) => {
                const color = item.matched ? "#2e7d32" : "#b71c1c";
                const background = item.matched ? "#e8f5e9" : "#fdecea";
                const levelLabel = item.matched ? `${item.your_level}%${item.verified ? " · verified" : " · self-reported"}` : "missing · 0%";
                return (
                  <span key={item.skill} style={{ padding: "5px 10px", borderRadius: "14px", fontSize: "12px", background, color }}>
                    {item.skill}: {levelLabel}
                  </span>
                );
              })}
            </div>
          </div>

          <button disabled={appliedIds.has(match.id) || applyingId === match.id} onClick={() => apply(match.id)} style={{ marginTop: "14px", padding: "8px 18px", borderRadius: "8px", border: "none", background: appliedIds.has(match.id) ? "#888" : "#764ba2", color: "white", fontWeight: "bold", cursor: "pointer" }}>
            {appliedIds.has(match.id) ? "Applied" : applyingId === match.id ? "Applying..." : "Apply"}
          </button>
        </div>
      ))}
    </div>
  );
}

