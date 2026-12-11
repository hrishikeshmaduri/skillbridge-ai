import { useEffect, useState } from "react";
import { apiGet } from "./api";

export default function CareerPlan() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const load = async (role = "") => {
    try { const result = await apiGet(`/career/insights${role ? `?role=${encodeURIComponent(role)}` : ""}`); setData(result); setSelected(result.selected_role || ""); }
    catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, []);

  const choose = (role) => { setSelected(role); load(role); };
  const current = data?.roles?.find((role) => role.role === selected);
  return <main className="page">
    <header className="page-heading"><div><p className="eyebrow">SKILL GAP → CAREER → LEARNING</p><h1>Your career plan</h1><p>Compare your current profile with role benchmarks and see the skills to build next.</p></div></header>
    {error && <p className="notice error" role="alert">{error}</p>}
    {data && <>
      <section className="panel"><div className="section-heading"><div><h2>Career directions</h2><p className="muted">Match is an explainable prototype indicator, not a hiring guarantee.</p></div></div>
        <div className="role-grid">{data.roles.map((role) => <button key={role.role} className={`role-card ${selected === role.role ? "selected" : ""}`} onClick={() => choose(role.role)}><span className="role-score">{role.match_score}%</span><b>{role.role}</b><span>{role.gaps.length} skills below benchmark</span></button>)}</div>
      </section>
      {current && <section className="panel"><h2>{current.role}: skill breakdown</h2><div className="table-wrap"><table><thead><tr><th>Skill</th><th>Your level</th><th>Role target</th><th>Gap</th><th>Evidence</th></tr></thead><tbody>{current.breakdown.map((skill) => <tr key={skill.skill}><td>{skill.skill}</td><td>{skill.current}%</td><td>{skill.target}%</td><td>{skill.gap > 0 ? `${skill.gap}%` : "On track"}</td><td>{skill.verified ? "Quiz verified" : skill.current > 0 ? "Self-reported" : "Not added"}</td></tr>)}</tbody></table></div></section>}
      <section className="panel"><h2>Suggested learning roadmap</h2><p className="muted">Work on the largest gaps first, add practical evidence to your portfolio, then reassess.</p>{data.roadmap.length === 0 ? <p className="empty-state">Your current skills meet this role’s prototype benchmarks. Keep building projects and reassess as your goals change.</p> : <ol className="roadmap-list">{data.roadmap.map((step, index) => <li key={step.skill}><span className="step-number">{index + 1}</span><div><b>{step.skill}</b><p>{step.action}</p><small>Current {step.current}% · target {step.target}% · gap {step.gap}%</small></div></li>)}</ol>}</section>
      <p className="method-note">{data.method}</p>
    </>}
  </main>;
}

