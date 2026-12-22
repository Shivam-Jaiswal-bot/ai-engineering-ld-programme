/**
 * Stage 1 — stateless. Nothing is remembered: every request reaches the model
 * as system + current prompt only, so "which language did I say?" cannot work.
 */
export function createStatelessMemory() {
  return {
    mode: "stateless",
    getHistory: () => [],
    saveTurn: () => {},
    clear: () => {},
  };
}
