/**
 * The evaluation rubric and output contract.
 *
 * The rubric is *guidance* for the model, not deterministic grading: the same
 * answer can receive slightly different scores across runs. What we CAN make
 * deterministic is the output shape, which `checkEvaluationFormat` verifies.
 */

export const SCORE_BANDS = Object.freeze([
  { range: "9-10", verdict: "Correct", meaning: "Accurate and complete for the stated difficulty; key concepts explained clearly." },
  { range: "6-8", verdict: "Mostly correct", meaning: "Core idea is accurate, with minor gaps or imprecise wording." },
  { range: "3-5", verdict: "Partially correct", meaning: "Some correct elements, but key concepts are missing or partly wrong." },
  { range: "1-2", verdict: "Incorrect", meaning: "The main claim is wrong or shows a fundamental misconception." },
  { range: "0", verdict: "Irrelevant", meaning: "Does not address the question, or contains no technical content." },
]);

export const VERDICTS = Object.freeze(SCORE_BANDS.map((band) => band.verdict));

/** Section labels, in the order they must appear in the response. */
export const SECTION_LABELS = Object.freeze([
  "Score",
  "Verdict",
  "Strengths",
  "Missing concepts",
  "Improved answer",
  "Follow-up",
]);

/** Models often bold labels ("**Score:**"); strip markdown emphasis for a clean, parseable plain-text contract. */
export function normalizeEvaluation(text) {
  return text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim();
}

/**
 * Verify the evaluation follows the contract: every section present in
 * order, an integer score within 0-10, and a known verdict.
 * Returns { valid, score, problems }.
 */
export function checkEvaluationFormat(text) {
  const problems = [];

  let lastIndex = -1;
  for (const label of SECTION_LABELS) {
    const index = text.search(new RegExp(`^${label}:`, "m"));
    if (index === -1) problems.push(`missing "${label}:" section`);
    else if (index < lastIndex) problems.push(`"${label}:" is out of order`);
    else lastIndex = index;
  }

  const scoreMatch = text.match(/^Score:\s*(\d{1,2})\s*\/\s*10\b/m);
  const score = scoreMatch ? Number(scoreMatch[1]) : null;
  if (score === null) problems.push('score must look like "Score: N/10"');
  else if (score > 10) problems.push("score must be between 0 and 10");

  const verdictMatch = text.match(/^Verdict:\s*(.+)$/m);
  const verdict = verdictMatch?.[1].trim().replace(/\.$/, "");
  if (verdictMatch && !VERDICTS.some((v) => v.toLowerCase() === verdict.toLowerCase())) {
    problems.push(`verdict must be one of: ${VERDICTS.join(", ")}`);
  }

  return { valid: problems.length === 0, score: problems.length === 0 ? score : null, problems };
}
