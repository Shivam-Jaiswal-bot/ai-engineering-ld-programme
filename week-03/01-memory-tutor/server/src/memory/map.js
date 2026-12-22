/**
 * Stage 3 — Map keyed by conversationId (the real implementation).
 *
 * - get: unseen IDs simply have no history (an empty array), nothing is created on read.
 * - set: the user/assistant PAIR is appended only after a successful model reply.
 * - delete: clears one conversation without touching others.
 *
 * Limits (documented, not solved here): lives in RAM (lost on restart), grows
 * without bound, IDs are partitions not authentication, and two concurrent
 * turns on one ID can both read the same history before either is saved.
 */
export function createMapMemory() {
  const conversations = new Map();
  return {
    mode: "map",
    getHistory(conversationId) {
      return (conversations.get(conversationId) ?? []).map((m) => ({ ...m })); // copy: callers cannot mutate memory
    },
    saveTurn(conversationId, userText, assistantText) {
      const history = conversations.get(conversationId) ?? [];
      history.push({ role: "user", content: userText }, { role: "assistant", content: assistantText });
      conversations.set(conversationId, history);
    },
    clear(conversationId) {
      return conversations.delete(conversationId);
    },
    size: () => conversations.size,
  };
}
