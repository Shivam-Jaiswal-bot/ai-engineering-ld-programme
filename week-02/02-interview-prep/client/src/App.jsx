import { useEffect, useState } from "react";
import History from "./pages/History.jsx";
import Practice from "./pages/Practice.jsx";
import Profiles from "./pages/Profiles.jsx";
import { api } from "./services/api.js";

const PAGES = ["Profiles", "Practice", "History"];

export default function App() {
  const [page, setPage] = useState("Profiles");
  const [profiles, setProfiles] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");

  async function loadProfiles() {
    try {
      const list = await api("/profiles");
      setProfiles(list);
      setSelectedId((current) => current || list[0]?._id || "");
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    let active = true;
    api("/profiles")
      .then((list) => {
        if (!active) return;
        setProfiles(list);
        setSelectedId(list[0]?._id || "");
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);

  const selected = profiles.find((p) => p._id === selectedId);

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          Interview <span>Prep</span>
        </div>
        <small>PLACEMENT PRACTICE</small>
        <nav>
          {PAGES.map((p) => (
            <button key={p} className={page === p ? "active" : ""} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
        <footer>Week 2 · Assignment 02</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error}{" "}
            <button className="secondary" onClick={loadProfiles}>
              Retry
            </button>
          </div>
        )}
        {page !== "Profiles" && (
          <label className="panel">
            Active profile
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              <option value="">Select a profile</option>
              {profiles.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.role} · {p.experienceLevel} · {p.topics.join(", ")}
                </option>
              ))}
            </select>
          </label>
        )}
        {page === "Profiles" && (
          <Profiles profiles={profiles} onCreated={loadProfiles} onUse={(id) => { setSelectedId(id); setPage("Practice"); }} />
        )}
        {page === "Practice" && <Practice key={selectedId} profile={selected} />}
        {page === "History" && <History key={selectedId} profile={selected} />}
      </main>
    </div>
  );
}
