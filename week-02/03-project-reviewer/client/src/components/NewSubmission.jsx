import { useState } from "react";
import { api } from "../services/api.js";

const EMPTY = { rubricId: "", projectName: "", summary: "", codeExcerpt: "" };

export default function NewSubmission({ rubrics, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/submissions", "POST", form);
      setForm(EMPTY);
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel">
      <h2>New submission (synthetic)</h2>
      <form onSubmit={submit}>
        <label>
          Rubric
          <select required value={form.rubricId} onChange={set("rubricId")}>
            <option value="">Select a rubric</option>
            {rubrics.map((r) => (
              <option key={r._id} value={r._id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Project name
          <input required maxLength={120} value={form.projectName} onChange={set("projectName")} />
        </label>
        <label>
          Summary
          <textarea required maxLength={5000} value={form.summary} onChange={set("summary")} />
        </label>
        <label>
          Code excerpt (optional)
          <textarea maxLength={10000} rows={6} value={form.codeExcerpt} onChange={set("codeExcerpt")} />
        </label>
        <div className="actions">
          <button disabled={pending}>{pending ? "Saving…" : "Save submission"}</button>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </section>
  );
}
