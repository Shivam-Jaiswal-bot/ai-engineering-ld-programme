import { useState } from "react";
import { api } from "../services/api.js";

const EMPTY = { role: "", experienceLevel: "Beginner", topics: "" };

export default function Profiles({ profiles, onCreated, onUse }) {
  const [form, setForm] = useState(EMPTY);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const topics = form.topics.split(",").map((t) => t.trim()).filter(Boolean);
      await api("/profiles", "POST", { role: form.role, experienceLevel: form.experienceLevel, topics });
      setForm(EMPTY);
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1>Interview profiles</h1>
      <section className="panel">
        <h2>New profile</h2>
        <form onSubmit={submit}>
          <label>
            Role
            <input required maxLength={100} value={form.role} onChange={set("role")} placeholder="Frontend Developer" />
          </label>
          <label>
            Experience level
            <select value={form.experienceLevel} onChange={set("experienceLevel")}>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </label>
          <label>
            Topics (comma-separated)
            <input required value={form.topics} onChange={set("topics")} placeholder="JavaScript, React, browser APIs" />
          </label>
          <div className="actions">
            <button disabled={pending}>{pending ? "Saving…" : "Create profile"}</button>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
        </form>
      </section>
      <div className="cards">
        {profiles.map((p) => (
          <article key={p._id}>
            <span className="tag">{p.experienceLevel}</span>
            <h2>{p.role}</h2>
            <p>{p.topics.join(" · ")}</p>
            <div className="actions">
              <button className="secondary" onClick={() => onUse(p._id)}>
                Practise with this profile
              </button>
            </div>
          </article>
        ))}
      </div>
      {!profiles.length && <p>No profiles yet.</p>}
    </>
  );
}
