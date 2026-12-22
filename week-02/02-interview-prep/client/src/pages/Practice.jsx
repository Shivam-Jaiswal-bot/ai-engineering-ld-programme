import { useState } from "react";
import { api } from "../services/api.js";

/** Lines like "1. What is a closure?" → ["What is a closure?", …] for one-click answering. */
const parseQuestions = (text) =>
  text
    .split("\n")
    .map((line) => /^\s*\d+[.)]\s*(.+)$/.exec(line)?.[1]?.trim())
    .filter(Boolean);

export default function Practice({ profile }) {
  const [count, setCount] = useState(5);
  const [set, setSet] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [review, setReview] = useState(null);
  const [pending, setPending] = useState(""); // "" | "generate" | "review"
  const [error, setError] = useState("");

  if (!profile) return <p>Select or create a profile first.</p>;

  async function generate() {
    setPending("generate");
    setError("");
    try {
      setSet(await api("/practice/generate", "POST", { profileId: profile._id, questionCount: Number(count) }));
    } catch (e) {
      setError(e.message);
    } finally {
      setPending("");
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    setPending("review");
    setError("");
    setReview(null);
    try {
      setReview(await api("/practice/review", "POST", { profileId: profile._id, question, answer, rubric }));
    } catch (err) {
      setError(err.message); // a failed evaluation is never shown as feedback
    } finally {
      setPending("");
    }
  }

  return (
    <>
      <h1>Practice</h1>
      <section className="panel">
        <h2>Generate questions</h2>
        <label>
          Number of questions (1–10)
          <input type="number" min={1} max={10} value={count} onChange={(e) => setCount(e.target.value)} />
        </label>
        <div className="actions">
          <button disabled={!!pending} onClick={generate}>
            {pending === "generate" ? "Generating…" : "Generate question set"}
          </button>
        </div>
        {set && (
          <>
            <p className="notes" aria-label="Generated questions">{set.questionsText}</p>
            <small>Saved {new Date(set.createdAt).toLocaleString()}. Click a question to answer it:</small>
            <ul>
              {parseQuestions(set.questionsText).map((q) => (
                <li key={q}>
                  <button type="button" className="secondary" onClick={() => setQuestion(q)}>
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="panel">
        <h2>Answer and get feedback</h2>
        <form onSubmit={submitReview}>
          <label>
            Question
            <textarea required maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <label>
            Your answer
            <textarea required maxLength={5000} rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <label>
            Rubric
            <select value={rubric} onChange={(e) => setRubric(e.target.value)}>
              <option value="conceptual">Conceptual interview</option>
              <option value="coding">Coding interview</option>
            </select>
          </label>
          <div className="actions">
            <button disabled={!!pending || !question.trim() || !answer.trim()}>
              {pending === "review" ? "Evaluating…" : "Evaluate my answer"}
            </button>
          </div>
        </form>
        {review && <p className="notes" aria-label="Feedback">{review.feedback}</p>}
      </section>
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
}
