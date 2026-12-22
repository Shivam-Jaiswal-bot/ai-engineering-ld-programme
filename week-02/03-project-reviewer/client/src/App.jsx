import { useEffect, useState } from "react";
import NewRubric from "./components/NewRubric.jsx";
import NewSubmission from "./components/NewSubmission.jsx";
import ReviewPanel from "./components/ReviewPanel.jsx";
import { api } from "./services/api.js";

export default function App() {
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [r, s] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(r);
      setSubmissions(s);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([api("/rubrics"), api("/submissions")])
      .then(([r, s]) => {
        if (!active) return;
        setRubrics(r);
        setSubmissions(s);
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);

  const selected = submissions.find((s) => s._id === selectedId);

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          Review <span>Desk</span>
        </div>
        <small>INSTRUCTOR DASHBOARD</small>
        <nav>
          {submissions.map((s) => (
            <button key={s._id} className={s._id === selectedId ? "active" : ""} onClick={() => setSelectedId(s._id)}>
              {s.projectName} · {s.status}
            </button>
          ))}
        </nav>
        <footer>Week 2 · Assignment 03 · synthetic data only</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error}{" "}
            <button className="secondary" onClick={load}>
              Retry
            </button>
          </div>
        )}
        {selected ? (
          <ReviewPanel key={selected._id} submission={selected} onChanged={load} onClose={() => setSelectedId("")} />
        ) : (
          <>
            <h1>Project submissions</h1>
            <p>Select a submission on the left to draft and approve feedback.</p>
            <div className="split">
              <NewRubric onCreated={load} />
              <NewSubmission rubrics={rubrics} onCreated={load} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
