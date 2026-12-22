import { useEffect, useState } from "react";
import { api } from "../services/api.js";

export default function History({ profile }) {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile) return;
    let active = true;
    api(`/profiles/${profile._id}/reviews`)
      .then((list) => active && setReviews(list))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [profile]);

  if (!profile) return <p>Select or create a profile first.</p>;
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!reviews) return <p role="status">Loading feedback…</p>;

  return (
    <>
      <h1>Feedback history</h1>
      {!reviews.length && <p>No saved feedback for this profile yet.</p>}
      <div className="cards">
        {reviews.map((r) => (
          <article key={r._id}>
            <span className="tag">{r.rubric}</span>
            <h2>{r.question}</h2>
            <p>
              <strong>Your answer:</strong> {r.answer}
            </p>
            <p className="notes">{r.feedback}</p>
            <small>{new Date(r.createdAt).toLocaleString()}</small>
          </article>
        ))}
      </div>
    </>
  );
}
