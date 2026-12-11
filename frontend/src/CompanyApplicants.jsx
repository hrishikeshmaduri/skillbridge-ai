import { useEffect, useState } from "react";
import { apiGet } from "./api";

export default function CompanyApplicants() {
  const [rows, setRows] = useState([]); const [error, setError] = useState("");
  useEffect(() => { apiGet("/company/applications").then(setRows).catch((e) => setError(e.message)); }, []);
  return <main className="page"><header className="page-heading"><div><p className="eyebrow">INDUSTRY CONNECTIONS</p><h1>Applicants</h1><p>Students who applied to opportunities posted by your company.</p></div></header>
    {error && <p className="notice error">{error}</p>}{rows.length === 0 && !error && <p className="empty-state">No applications received yet.</p>}
    <div className="stack-list">{rows.map((row) => <article className="panel applicant-card" key={row.id}><div className="section-heading"><div><h2>{row.student_name}</h2><p>{row.student_email} · {row.title}</p></div><span className="tag">Applied {new Date(row.applied_at).toLocaleDateString()}</span></div><div className="chip-row">{row.skills.length ? row.skills.map((skill) => <span className="skill-chip" key={skill.skill_name}>{skill.skill_name} · {skill.level}%{skill.verified ? " verified" : ""}</span>) : <span className="muted">No skills listed</span>}</div></article>)}</div>
  </main>;
}

