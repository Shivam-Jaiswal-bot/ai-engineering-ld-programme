/**
 * Deterministic second line of defence: the prompt forbids invented execution
 * claims and grades, but a model can still produce them. These patterns flag
 * the draft for the instructor; they never block or rewrite it.
 */
const RULES = [
  ["claims-execution", /\b(I|we)\s+(ran|executed|tested|compiled|cloned|ran the tests)\b/i],
  ["claims-test-results", /\b(all\s+)?tests?\s+(pass(ed)?|fail(ed)?)\b|\btest suite (passes|passed)\b/i],
  ["claims-repository-access", /\b(in|from) (the|your) (repo|repository|github)\b/i],
  ["assigns-grade", /\b(grade|score|marks?)\s*[:=]?\s*(\d{1,3}\s*(\/|out of)\s*\d{1,3}|[A-F][+-]?)(?![a-z])/i],
];

export function flagUnsupportedClaims(text) {
  return RULES.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}
