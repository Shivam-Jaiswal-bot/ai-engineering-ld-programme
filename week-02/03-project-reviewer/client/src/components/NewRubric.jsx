import { useState } from "react";
import { api } from "../services/api.js";

/** "Name: description" per line → [{ name, description }]. */
const parseCriteria = (text) =>
  text
    .split("\n")
    .map((line) => line.split(":"))
    .filter(([name, ...rest]) => name.trim() && rest.join(":").trim())
    .map(([name, ...rest]) => ({ name: name.trim(), description: rest.join(":").trim() }));

export default function NewRubric({ onCreated }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      await api("/rubrics", "POST", { title, assignmentInstructions: instructions, criteria: parseCriteria(criteria) });
      setTitle("");
      setInstructions("");
      setCriteria("");
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel">
      <h2>New rubric</h2>
      <form onSubmit={submit}>
        <label>
          Title
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Assignment instructions
          <textarea required value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </label>
        <label>
          Criteria (one per line, "Name: description")
          <textarea required rows={5} value={criteria} onChange={(e) => setCriteria(e.target.value)} placeholder={"Functionality: endpoints work\nValidation: rejects bad input"} />
        </label>
        <div className="actions">
          <button disabled={pending}>{pending ? "Saving…" : "Save rubric"}</button>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
    </section>
  );
}
