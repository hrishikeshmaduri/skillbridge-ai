import { useEffect, useState } from "react";
import { apiGet } from "./api";

export default function Assessments() {
  const [rows, setRows] = useState([]); const [error, setError] = useState("");
  useEffect(() => { apiGet("/assessments").then(setRows).catch((e) => setError(e.message)); }, []);
  return <main className="page"><header className="page-heading"><div><p className="eyebrow">ASSESS → LEARN → REASSESS</p><h1>Assessment history</h1><p>Your quiz results are one signal of skill progress. They do not replace practical project evidence.</p></div></header>
    {error && <p className="notice error" role="alert">{error}</p>}
    {rows.length === 0 && !error ? <p className="empty-state">No quiz results yet. Open Skills & assessments to take your first quiz.</p> : <section className="panel"><div className="table-wrap"><table><thead><tr><th>Skill</th><th>Score</th><th>Questions</th><th>Date</th><th>Evidence</th></tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.skill_name}-${row.taken_at}-${index}`}><td>{row.skill_name}</td><td>{row.score}%</td><td>{row.total}</td><td>{row.taken_at ? new Date(row.taken_at).toLocaleDateString() : "—"}</td><td><span className="tag success-tag">Quiz verified</span></td></tr>)}</tbody></table></div></section>}
  </main>;
}

