import { useState } from "react";
import { api } from "../services/api.js";

/**
 * W2-01: preview → (regenerate) → confirm.
 * Preview and regenerate never save; only "Save this plan" writes a StudyPlan.
 * The preview is tied to the goal it was generated for and is discarded when
 * the selected goal changes or the server reports the goal was edited (409).
 */
export default function AiPlanPreview({ goals, onSaved }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("idle"); // idle | generating | saving
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = status !== "idle";

  function selectGoal(id) {
    setGoalId(id);
    setPreview(null); // stale preview for another goal must not be saved
    setDraft("");
    setError("");
    setNotice("");
  }

  async function generate() {
    setStatus("generating");
    setError("");
    setNotice("");
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      setPreview(data);
      setDraft(data.generatedPlan);
    } catch (e) {
      setError(e.message);
    } finally {
      setStatus("idle");
    }
  }

  async function confirm() {
    setStatus("saving");
    setError("");
    try {
      await api("/plans/confirm", "POST", {
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        previewId: preview.previewId,
        generatedPlan: draft,
      });
      setPreview(null);
      setDraft("");
      setNotice("Plan saved. You can edit it below like any other plan.");
      await onSaved();
    } catch (e) {
      if (e.status === 409 && /changed/.test(e.message)) {
        setPreview(null);
        setDraft("");
      }
      setError(e.message);
    } finally {
      setStatus("idle");
    }
  }

  return (
    <section className="panel" aria-labelledby="ai-preview-title">
      <h2 id="ai-preview-title">Personalized AI study plan</h2>
      <label>
        Study goal
        <select value={goalId} disabled={busy} onChange={(e) => selectGoal(e.target.value)}>
          <option value="">Select a goal</option>
          {goals.map((g) => (
            <option key={g._id} value={g._id}>
              {g.subject} — due {String(g.deadline).slice(0, 10)}, {g.hoursPerDay} h/day
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button type="button" disabled={!goalId || busy} onClick={generate}>
          {status === "generating" ? "Generating…" : preview ? "Regenerate preview" : "Preview AI plan"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {preview && (
        <div className="preview">
          <p>
            <strong>{preview.days}</strong> day{preview.days === 1 ? "" : "s"} · <strong>{preview.availableHours}</strong> h
            total budget (calculated from the saved goal). Not saved yet — review and edit before saving.
          </p>
          <label>
            Draft plan (editable)
            <textarea rows={14} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <div className="actions">
            <button type="button" disabled={busy || !draft.trim()} onClick={confirm}>
              {status === "saving" ? "Saving…" : "Save this plan"}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={() => selectGoal(goalId)}>
              Discard
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
