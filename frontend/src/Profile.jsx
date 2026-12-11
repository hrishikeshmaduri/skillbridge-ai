import { useEffect, useState } from "react";
import { apiGet, apiPut, apiPost, apiDelete } from "./api";

const emptyProfile = { department: "", academic_year: "", career_goal: "", bio: "" };

export default function Profile() {
  const [profile, setProfile] = useState(emptyProfile);
  const [requests, setRequests] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [data, pending] = await Promise.all([apiGet("/profile"), apiGet("/faculty/link-requests")]);
      setProfile({ department: data.department || "", academic_year: data.academic_year || "", career_goal: data.career_goal || "", bio: data.bio || "" });
      setRequests(pending);
    } catch (error) { setMessage(error.message); }
  };
  useEffect(() => { load(); }, []);

  const save = async (event) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await apiPut("/profile", profile); setMessage("Profile saved."); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };

  const respond = async (id, status) => {
    try { await apiPost(`/faculty/link-requests/${id}`, { status }); await load(); }
    catch (error) { setMessage(error.message); }
  };

  const revoke = async (id) => {
    try { await apiDelete(`/faculty/links/${id}`); await load(); setMessage("Faculty access revoked."); }
    catch (error) { setMessage(error.message); }
  };

  return <main className="page">
    <header className="page-heading"><div><p className="eyebrow">STUDENT PROFILE</p><h1>Profile and faculty access</h1><p>Keep your academic context current. Faculty access requires your approval.</p></div></header>
    {message && <p className="notice" role="status">{message}</p>}
    <section className="panel">
      <h2>Academic profile</h2>
      <form className="form-grid" onSubmit={save}>
        <label>Department<input value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} placeholder="e.g. Computer Science" /></label>
        <label>Academic year<input value={profile.academic_year} onChange={(e) => setProfile({ ...profile, academic_year: e.target.value })} placeholder="e.g. 3rd year" /></label>
        <label>Career goal<select value={profile.career_goal} onChange={(e) => setProfile({ ...profile, career_goal: e.target.value })}><option value="">Choose a direction</option><option>Software Developer</option><option>Data Analyst</option><option>AI Engineer</option><option>Web Developer</option></select></label>
        <label className="wide-field">About you<textarea value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} rows={4} maxLength={500} placeholder="Share your learning interests and experience." /></label>
        <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
      </form>
    </section>
    <section className="panel">
      <h2>Faculty access requests</h2>
      {requests.length === 0 ? <p className="muted">No pending requests or active faculty links.</p> : <div className="stack-list">{requests.map((item) => <article className="list-row" key={item.id}><div><b>{item.faculty_name}</b><p>{item.faculty_email}</p></div>{item.status === "pending" ? <div className="button-row"><button className="primary-button" onClick={() => respond(item.id, "accepted")}>Approve</button><button className="quiet-button" onClick={() => respond(item.id, "declined")}>Decline</button></div> : <div className="button-row"><span className="tag success-tag">Access active</span><button className="quiet-button" onClick={() => revoke(item.id)}>Revoke</button></div>}</article>)}</div>}
    </section>
  </main>;
}

