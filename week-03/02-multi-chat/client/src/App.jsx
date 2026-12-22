import { useState } from "react";
import { addChat, appendMessage, initialState, markLastUserFailed, removeChat, selectChat } from "./lib/chats.js";
import { api } from "./services/api.js";

export default function App() {
  // Lazy initializer: ONE UUID for the first chat, not a new one per render or request.
  const [state, setState] = useState(() => initialState(crypto.randomUUID()));
  const [prompt, setPrompt] = useState("");
  const [pendingId, setPendingId] = useState(null); // conversation awaiting a reply
  const [notice, setNotice] = useState("");
  const active = state.chats[state.activeId];
  const busy = pendingId !== null;

  async function send(e) {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || busy) return;
    const originId = state.activeId; // captured BEFORE awaiting: replies are routed by this, not by activeId
    setState((s) => appendMessage(s, originId, { role: "user", content: text }));
    setPrompt("");
    setNotice("");
    setPendingId(originId);
    try {
      const data = await api("/tutor/chat", "POST", { conversationId: originId, prompt: text });
      if (data.conversationId !== originId) throw new Error("Reply belonged to a different conversation");
      setState((s) => appendMessage(s, originId, { role: "assistant", content: data.response }));
    } catch (err) {
      setState((s) => markLastUserFailed(s, originId, err.message));
    } finally {
      setPendingId(null);
    }
  }

  async function deleteChat(id) {
    // Bonus: removes the local transcript AND the server's in-memory history for this ID.
    try {
      await api(`/tutor/conversations/${encodeURIComponent(id)}`, "DELETE");
      setState((s) => removeChat(s, id, crypto.randomUUID()));
      setNotice("Chat deleted here and on the server.");
    } catch (err) {
      setNotice(`Could not delete on the server: ${err.message}`);
    }
  }

  return (
    <div className="chat-layout">
      <aside>
        <h1>Tutor chats</h1>
        <button onClick={() => setState((s) => addChat(s, crypto.randomUUID()))} disabled={busy}>
          + New chat
        </button>
        <ul aria-label="Chats">
          {state.order.map((id) => (
            <li key={id}>
              <button
                className={id === state.activeId ? "active" : ""}
                aria-current={id === state.activeId}
                disabled={busy && id !== state.activeId}
                title={busy ? "Wait for the reply before switching" : id}
                onClick={() => setState((s) => selectChat(s, id))}>
                {state.chats[id].title}
              </button>
            </li>
          ))}
        </ul>
        <small>Chats live only in this tab: a refresh clears this list (no browser persistence).</small>
      </aside>
      <main>
        <header>
          <h2>{active.title}</h2>
          <code aria-label="Conversation ID">{active.id}</code>
          <button className="secondary" disabled={busy} onClick={() => deleteChat(active.id)}>
            Delete chat
          </button>
        </header>
        <ol className="transcript" aria-label="Transcript">
          {active.messages.length === 0 && <li className="empty">Ask the tutor anything about code.</li>}
          {active.messages.map((m, i) => (
            <li key={i} className={`msg ${m.role}${m.failed ? " failed" : ""}`}>
              <strong>{m.role === "user" ? "You" : "Tutor"}</strong>
              <p>{m.content}</p>
              {m.failed && <p role="alert" className="error">Not answered: {m.error}</p>}
            </li>
          ))}
          {pendingId === active.id && <li className="msg assistant pending" role="status">Tutor is thinking…</li>}
        </ol>
        {notice && <p role="status">{notice}</p>}
        <form onSubmit={send}>
          <textarea
            aria-label="Message"
            value={prompt}
            maxLength={4000}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send(e);
            }}
          />
          <button disabled={busy || !prompt.trim()}>{busy ? "Waiting…" : "Send"}</button>
        </form>
      </main>
    </div>
  );
}
