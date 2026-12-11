import { useEffect, useState } from "react";
import { apiGet, apiPost } from "./api";

export default function Institution() {
  const [section, setSection] = useState("overview");
  const [students, setStudents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    try {
      const [roster, stats, links] = await Promise.all([apiGet("/faculty/students"), apiGet("/faculty/analytics"), apiGet("/faculty/link-requests")]);
      setStudents(roster.students || []); setAnalytics(stats); setRequests(links);
    } catch (error) { setMessage(error.message); }
  };
  useEffect(() => { load(); }, []);

  const requestAccess = async (event) => {
    event.preventDefault(); setMessage("");
    try { await apiPost("/faculty/link-requests", { email }); setEmail(""); setMessage("Request sent. The student must approve access."); await load(); }
    catch (error) { setMessage(error.message); }
  };

  const showStudent = async (student) => {
    setSelected({ loading: true }); setSection("student");
    try { setSelected(await apiGet(`/faculty/students/${student.id}`)); }
    catch (error) { setSelected({ error: error.message }); }
  };

  const nav = [{ id: "overview", label: "Overview" }, { id: "students", label: "Students" }, { id: "analytics", label: "Skill gap analytics" }, { id: "requests", label: `Access requests${analytics?.pending_requests ? ` · ${analytics.pending_requests}` : ""}` }];
  return <main className="page">
    <header className="page-heading"><div><p className="eyebrow">FACULTY WORKSPACE</p><h1>Student monitoring</h1><p>Monitor only students who have approved your access request.</p></div><div className="page-actions"><button className="primary-button" onClick={() => setSection("students")}>View students</button></div></header>
    {message && <p className="notice" role="status">{message}</p>}
    <nav className="section-tabs" aria-label="Faculty sections">{nav.map((item) => <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => { setSection(item.id); setSelected(null); }}>{item.label}</button>)}</nav>

    {section === "overview" && analytics && <>
      <div className="metric-grid"><Metric label="Approved students" value={analytics.student_count} /><Metric label="Assessed" value={`${analytics.assessed_count} / ${analytics.student_count}`} /><Metric label="Average skill level" value={`${analytics.average_skill_level}%`} /><Metric label="Need attention" value={analytics.needs_attention} /></div>
      <section className="panel"><div className="section-heading"><div><h2>Students to follow up with</h2><p className="muted">Based on a profile average below 40%.</p></div><button className="text-button" onClick={() => setSection("students")}>See roster →</button></div>
        {students.filter((student) => student.avg_level < 40).length === 0 ? <p className="empty-state">No linked students currently fall below this indicator.</p> : students.filter((student) => student.avg_level < 40).map((student) => <StudentRow key={student.id} student={student} onOpen={showStudent} />)}
      </section>
      <section className="panel"><h2>Connect a student</h2><p className="muted">Send a request by the student’s registered email. Their learning records remain private until they approve.</p><form className="inline-form" onSubmit={requestAccess}><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.edu"/><button className="primary-button">Request access</button></form></section>
    </>}

    {section === "students" && <section className="panel"><div className="section-heading"><div><h2>Approved students</h2><p className="muted">Select a student to review their profile and learning progress.</p></div></div>
      <form className="inline-form" onSubmit={requestAccess}><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Student email to request access"/><button className="primary-button">Request access</button></form>
      <div className="stack-list">{students.map((student) => <StudentRow key={student.id} student={student} onOpen={showStudent} />)}</div>{students.length === 0 && <p className="empty-state">No students have approved access yet. Send a request above.</p>}
    </section>}

    {section === "analytics" && analytics && <section className="panel"><h2>Skill-gap overview</h2><p className="muted">Aggregate skills from your approved students. “Needs attention” counts below 40% and is a prototype indicator.</p>
      {analytics.skill_gaps.length === 0 ? <p className="empty-state">No skill records yet.</p> : <div className="table-wrap"><table><thead><tr><th>Skill</th><th>Average level</th><th>Students with this skill</th><th>Below 40%</th></tr></thead><tbody>{analytics.skill_gaps.map((row) => <tr key={row.skill}><td>{row.skill}</td><td>{row.average}%</td><td>{row.students}</td><td>{row.below_40}</td></tr>)}</tbody></table></div>}
      <div className="metric-grid compact"><Metric label="Average assessment score" value={`${analytics.average_assessment_score}%`} /><Metric label="Highest assessment score" value={`${analytics.top_score}%`} /></div>
    </section>}

    {section === "requests" && <section className="panel"><h2>Access requests you sent</h2>{requests.length === 0 ? <p className="empty-state">No requests yet.</p> : <div className="stack-list">{requests.map((row) => <article className="list-row" key={row.id}><div><b>{row.student_name}</b><p>{row.student_email}</p></div><span className={`tag ${row.status === "accepted" ? "success-tag" : ""}`}>{row.status}</span></article>)}</div>}</section>}

    {section === "student" && selected && <section className="panel">{selected.loading ? <p>Loading student record…</p> : selected.error ? <p className="notice error">{selected.error}</p> : <StudentDetail student={selected} onBack={() => setSection("students")} />}</section>}
  </main>;
}

function Metric({ label, value }) { return <article className="metric-card"><span>{label}</span><strong>{value}</strong></article>; }

function StudentRow({ student, onOpen }) {
  return <article className="student-row"><div className="avatar">{student.name.slice(0, 1).toUpperCase()}</div><div className="student-main"><b>{student.name}</b><span>{student.email}</span><small>{student.skill_count} skills · {student.assessment_count} assessments</small></div><div className="student-score"><strong>{student.avg_level}%</strong><span>profile level</span></div><button className="quiet-button" onClick={() => onOpen(student)}>View profile</button></article>;
}

function StudentDetail({ student, onBack }) {
  return <div className="student-detail"><button className="text-button" onClick={onBack}>← Back to students</button><header><p className="eyebrow">AUTHORIZED STUDENT RECORD</p><h2>{student.name}</h2><p>{student.email} · {student.profile?.department || "Department not set"} · {student.profile?.academic_year || "Year not set"}</p><p>Career goal: {student.profile?.career_goal || "Not set"}</p>{student.profile?.bio && <p>{student.profile.bio}</p>}</header>
    <h3>Skills</h3>{student.skills.length ? <div className="table-wrap"><table><thead><tr><th>Skill</th><th>Level</th><th>Evidence</th></tr></thead><tbody>{student.skills.map((skill) => <tr key={skill.skill_name}><td>{skill.skill_name}</td><td>{skill.level}%</td><td>{skill.verified ? "Quiz verified" : "Self-reported"}</td></tr>)}</tbody></table></div> : <p className="muted">No skills added.</p>}
    <h3>Assessment history</h3>{student.assessments.length ? <div className="table-wrap"><table><thead><tr><th>Skill</th><th>Score</th><th>Date</th></tr></thead><tbody>{student.assessments.map((row, i) => <tr key={`${row.skill_name}-${i}`}><td>{row.skill_name}</td><td>{row.score}% ({row.total} questions)</td><td>{row.taken_at ? new Date(row.taken_at).toLocaleDateString() : "—"}</td></tr>)}</tbody></table></div> : <p className="muted">No assessments recorded.</p>}
    <h3>Portfolio</h3>{student.portfolio.length ? <div className="portfolio-grid">{student.portfolio.map((item, i) => <article className="portfolio-card" key={`${item.title}-${i}`}><span className="tag">{item.item_type}</span><h4>{item.title}</h4><p>{item.description}</p>{item.issuer && <small>{item.issuer}</small>}</article>)}</div> : <p className="muted">No portfolio items.</p>}
    <h3>Career indicators</h3><div className="chip-row">{student.career.map((role) => <span className="skill-chip" key={role.role}>{role.role} · {role.match_score}%</span>)}</div>
  </div>;
}

