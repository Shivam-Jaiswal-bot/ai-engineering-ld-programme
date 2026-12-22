import { useState } from "react";
import { api } from "../services/api.js";

// Stateless assistant (Class 3): every question is answered on its own; no memory.
export default function Chat() {
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function ask(e) {
    e.preventDefault();
    if (!prompt.trim() || pending) return;
    setPending(true);
    setError("");
    try {
      const data = await api("/ai/chat", "POST", { prompt });
      setAnswer(data.response);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1>Study assistant</h1>
      <section className="panel">
        <form onSubmit={ask}>
          <label>
            Ask a study question
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={4000} />
          </label>
          <div className="actions">
            <button disabled={pending || !prompt.trim()}>{pending ? "Thinking…" : "Ask"}</button>
          </div>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
        {answer && <p className="notes">{answer}</p>}
        <small>Each question is answered independently — the assistant has no conversation memory.</small>
      </section>
    </>
  );
}
