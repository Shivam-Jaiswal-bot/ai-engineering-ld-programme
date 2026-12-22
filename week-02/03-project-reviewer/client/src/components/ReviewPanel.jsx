import { useEffect, useState } from "react";
import { api } from "../services/api.js";

const FLAG_TEXT = {
  "claims-execution": "claims the code was run",
  "claims-test-results": "mentions test results the reviewer could not have",
  "claims-repository-access": "refers to a repository it never saw",
  "assigns-grade": "assigns a grade (not allowed)",
};

/** Drafts (AI) and final feedback (instructor) are always shown separately. */
export default function ReviewPanel({ submission, onChanged, onClose }) {
  const [reviews, setReviews] = useState(null);
  const [edits, setEdits] = useState({});
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api(`/submissions/${submission._id}/reviews`)
      .then((list) => active && setReviews(list))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [submission._id]);

  async function refresh() {
    setReviews(await api(`/submissions/${submission._id}/reviews`));
    await onChanged();
  }

  async function generate() {
    setPending("generate");
    setError("");
    try {
      await api(`/submissions/${submission._id}/reviews`, "POST");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending("");
    }
  }

  async function approve(review) {
    setPending(review._id);
    setError("");
    try {
      await api(`/reviews/${review._id}/approve`, "PATCH", { finalFeedback: edits[review._id] ?? review.draftFeedback });
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending("");
    }
  }

  const hasApproved = reviews?.some((r) => r.status === "approved");

  return (
    <>
      <button className="secondary" onClick={onClose}>
        ‹ All submissions
      </button>
      <h1>{submission.projectName}</h1>
      <p>
        Rubric: <strong>{submission.rubricId?.title}</strong> · Status: <strong>{submission.status}</strong>
      </p>
      <section className="panel">
        <h2>Submission evidence</h2>
        <p className="notes">{submission.summary}</p>
        {submission.codeExcerpt ? <pre className="notes">{submission.codeExcerpt}</pre> : <p><em>No code excerpt provided.</em></p>}
        <div className="actions">
          <button disabled={!!pending} onClick={generate}>
            {pending === "generate" ? "Drafting…" : hasApproved ? "Generate another draft (comparison)" : "Generate AI draft"}
          </button>
        </div>
      </section>
      {error && <p role="alert" className="error">{error}</p>}
      {!reviews && !error && <p role="status">Loading reviews…</p>}
      {reviews?.length === 0 && <p>No drafts yet.</p>}
      {reviews?.map((r) => (
        <article key={r._id} className={`panel ${r.status}`} aria-label={`Review ${r.status}`}>
          <span className="tag">{r.status === "approved" ? "Approved — released" : "AI draft — not released"}</span>
          {r.flags?.length > 0 && (
            <p className="warning" role="note">
              Check before approving: this draft {r.flags.map((f) => FLAG_TEXT[f] ?? f).join("; ")}.
            </p>
          )}
          <h3>AI draft</h3>
          <p className="notes">{r.draftFeedback}</p>
          {r.status === "approved" ? (
            <>
              <h3>Instructor-approved feedback</h3>
              <p className="notes">{r.finalFeedback}</p>
              <small>Approved {new Date(r.approvedAt).toLocaleString()}</small>
            </>
          ) : (
            <>
              <label>
                Final feedback (edit before approving)
                <textarea rows={8} value={edits[r._id] ?? r.draftFeedback} onChange={(e) => setEdits((m) => ({ ...m, [r._id]: e.target.value }))} />
              </label>
              <div className="actions">
                <button disabled={!!pending || hasApproved || !(edits[r._id] ?? r.draftFeedback).trim()} onClick={() => approve(r)}>
                  {pending === r._id ? "Approving…" : "Approve & release"}
                </button>
                {hasApproved && <small>Another review is already approved; this draft is for comparison only.</small>}
              </div>
            </>
          )}
        </article>
      ))}
    </>
  );
}
