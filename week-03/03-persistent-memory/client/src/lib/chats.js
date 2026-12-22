/**
 * Pure, immutable chat-state helpers (unit-tested with node:test).
 *
 * State shape:
 *   { chats: { [id]: { id, title, messages: [{ role, content, failed? }] } },
 *     order: [id, …]  // newest first, for the sidebar
 *     activeId }
 * The visible transcript is DERIVED: state.chats[state.activeId].messages.
 */

export const NEW_CHAT_TITLE = "New chat";

export function createChat(id) {
  if (typeof id !== "string" || !id) throw new TypeError("createChat needs an id (use crypto.randomUUID())");
  return { id, title: NEW_CHAT_TITLE, messages: [] };
}

export function initialState(id) {
  const chat = createChat(id);
  return { chats: { [chat.id]: chat }, order: [chat.id], activeId: chat.id };
}

export function addChat(state, id) {
  const chat = createChat(id);
  return { chats: { ...state.chats, [chat.id]: chat }, order: [chat.id, ...state.order], activeId: chat.id };
}

export function selectChat(state, id) {
  return state.chats[id] ? { ...state, activeId: id } : state;
}

/** First user message becomes the title (no LLM-generated titles). */
export function titleFrom(prompt, max = 40) {
  const t = prompt.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Append to a SPECIFIC chat (the one that originated the request), never "whatever is active now". */
export function appendMessage(state, chatId, message) {
  const chat = state.chats[chatId];
  if (!chat) return state; // chat was deleted meanwhile: drop the late reply
  const isFirstUser = message.role === "user" && !chat.messages.some((m) => m.role === "user");
  const updated = {
    ...chat,
    title: isFirstUser ? titleFrom(message.content) : chat.title,
    messages: [...chat.messages, message],
  };
  return { ...state, chats: { ...state.chats, [chatId]: updated } };
}

/** Mark the latest user message of that chat as failed; never invent an assistant reply. */
export function markLastUserFailed(state, chatId, error) {
  const chat = state.chats[chatId];
  if (!chat) return state;
  const idx = chat.messages.map((m) => m.role).lastIndexOf("user");
  if (idx === -1) return state;
  const messages = chat.messages.map((m, i) => (i === idx ? { ...m, failed: true, error } : m));
  return { ...state, chats: { ...state.chats, [chatId]: { ...chat, messages } } };
}

/** Remove a chat locally; if it was active, fall back to the newest remaining or a fresh one. */
export function removeChat(state, id, newId) {
  if (!state.chats[id]) return state;
  const chats = Object.fromEntries(Object.entries(state.chats).filter(([key]) => key !== id));
  const order = state.order.filter((x) => x !== id);
  if (order.length === 0) return initialState(newId);
  return { chats, order, activeId: state.activeId === id ? order[0] : state.activeId };
}

/**
 * Rebuild the sidebar from GET /api/conversations ([{ id, title, updatedAt }], newest first).
 * Transcripts start as `null` (not loaded) and are fetched lazily when a chat is opened.
 */
export function hydrate(list, newId) {
  if (!Array.isArray(list) || list.length === 0) return initialState(newId);
  const chats = Object.fromEntries(list.map((c) => [c.id, { id: c.id, title: c.title, messages: null }]));
  return { chats, order: list.map((c) => c.id), activeId: list[0].id };
}

/** Store a transcript loaded from the server (ignored if the chat no longer exists). */
export function setMessages(state, chatId, messages) {
  const chat = state.chats[chatId];
  if (!chat) return state;
  return { ...state, chats: { ...state.chats, [chatId]: { ...chat, messages } } };
}
