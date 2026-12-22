/**
 * Stage 2 — ONE module-level array (intermediate exercise, deliberately unsafe).
 * The conversationId is ignored, so every conversation reads and writes the
 * same history: chat B can see chat A's facts. Kept to demonstrate the risk.
 */
export function createArrayMemory() {
  const history = []; // shared by ALL conversations
  return {
    mode: "array",
    getHistory: () => history.map((m) => ({ ...m })),
    saveTurn: (_conversationId, userText, assistantText) => {
      history.push({ role: "user", content: userText }, { role: "assistant", content: assistantText });
    },
    clear: () => {
      history.length = 0; // clears EVERY conversation — another reason this design is wrong
    },
  };
}
