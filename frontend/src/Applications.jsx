import { useEffect, useState } from "react";
import { apiGet } from "./api";

export default function Applications() {
  const [rows, setRows] = useState([]); const [error, setError] = useState("");
  useEffect(() => { apiGet("/applications").then(setRows).catch((e) => setError(e.message)); }, []);
  return <main className="page"><header className="page-heading"><div><p className="eyebrow">OPPORTUNITY TRACKING</p><h1>My applications</h1><p>Review opportunities you have applied to.</p></div></header>
    {error && <p className="notice error">{error}</p>}{rows.length === 0 && !error && <p className="empty-state">No applications yet. Explore opportunities to get started.</p>}
    <div className="stack-list">{rows.map((row) => <article className="panel list-row" key={row.id}><div><h2>{row.title}</h2><p>{row.company}{row.applied_at ? ` · Applied ${new Date(row.applied_at).toLocaleDateString()}` : ""}</p>{row.description && <p className="muted">{row.description}</p>}</div><span className="tag">Submitted</span></article>)}</div>
  </main>;
}

