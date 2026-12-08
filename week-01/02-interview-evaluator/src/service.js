import { UpstreamError } from "./errors.js";
import { buildEvaluationMessages } from "./prompt.js";
import { checkEvaluationFormat, normalizeEvaluation } from "./rubric.js";
import { extractText } from "./text.js";

/**
 * Evaluates a candidate answer with a single `llm.invoke()` call — no agent,
 * because the task needs judgement, not external capabilities.
 *
 * Output-contract guard: if the model's reply is empty or malformed (missing
 * sections, score outside 0-10), retry once, then fail with 502 rather than
 * returning something the client cannot rely on.
 */
export function createEvaluationService({ llm, timeoutMs = 30_000, maxAttempts = 2, logger = console }) {
  return {
    async evaluate(input) {
      const messages = buildEvaluationMessages(input);
      let lastProblems = [];

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        let aiMessage;
        try {
          aiMessage = await llm.invoke(messages, { signal: AbortSignal.timeout(timeoutMs) });
        } catch (error) {
          throw new UpstreamError("Gemini (LangChain) request failed", { cause: error });
        }

        const text = normalizeEvaluation(extractText(aiMessage));
        const check = text ? checkEvaluationFormat(text) : { valid: false, problems: ["empty response"] };
        if (check.valid) return text;

        lastProblems = check.problems;
        logger.warn(`[evaluator] attempt ${attempt}/${maxAttempts} rejected: ${check.problems.join("; ")}`);
      }

      throw new UpstreamError("Model did not return a well-formed evaluation", {
        cause: new Error(lastProblems.join("; ")),
      });
    },
  };
}
