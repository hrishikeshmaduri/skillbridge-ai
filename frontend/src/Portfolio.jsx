import { useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost } from "./api";

const blank = { item_type: "project", title: "", description: "", url: "", issuer: "" };
const labels = { project: "Project", certificate: "Certificate", achievement: "Achievement" };

export default function Portfolio() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState("");
  const load = async () => { try { setItems(await apiGet("/portfolio")); } catch (e) { setMessage(e.message); } };
  useEffect(() => { load(); }, []);
  const submit = async (event) => {
    event.preventDefault(); setMessage("");
    try { await apiPost("/portfolio", form); setForm(blank); await load(); setMessage("Portfolio item added."); }
    catch (e) { setMessage(e.message); }
  };
  const remove = async (id) => {
    try { await apiDelete(`/portfolio/${id}`); await load(); }
    catch (e) { setMessage(e.message); }
  };
  return <main className="page">
    <header className="page-heading"><div><p className="eyebrow">EVIDENCE OF YOUR LEARNING</p><h1>Portfolio</h1><p>Add projects, certificates, and achievements to support your skill profile.</p></div></header>
    {message && <p className="notice" role="status">{message}</p>}
    <section className="panel"><h2>Add to portfolio</h2><form className="form-grid" onSubmit={submit}>
      <label>Type<select value={form.item_type} onChange={(e) => setForm({ ...form, item_type: e.target.value })}><option value="project">Project</option><option value="certificate">Certificate</option><option value="achievement">Achievement</option></select></label>
      <label>Title<input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Campus sustainability dashboard" /></label>
      <label>Issuer or organization<input value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} placeholder="Optional" /></label>
      <label>Evidence link<input type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" /></label>
      <label className="wide-field">Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What did you build or learn?" /></label>
      <button className="primary-button">Add item</button>
    </form></section>
    <section className="panel"><h2>Your work</h2>{items.length === 0 ? <p className="empty-state">Your portfolio is empty. Add a project, certificate, or achievement above.</p> : <div className="portfolio-grid">{items.map((item) => <article className="portfolio-card" key={item.id}><span className="tag">{labels[item.item_type]}</span><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}{item.issuer && <small>{item.issuer}</small>}{item.url && <a href={item.url} target="_blank" rel="noreferrer">View evidence</a>}<button className="text-button" onClick={() => remove(item.id)}>Remove</button></article>)}</div>}</section>
  </main>;
}

