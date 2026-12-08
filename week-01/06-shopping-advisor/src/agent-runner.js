import { randomUUID } from "node:crypto";
import { UpstreamError } from "./errors.js";
import { redactSecrets } from "./redact.js";
import { extractText } from "./text.js";

const PREVIEW_CHARS = 240;

function preview(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS)}…` : text;
}

/**
 * Build a trace of tools that ACTUALLY executed.
 *
 * The agent loop is: model requests tool call(s) → runtime executes them →
 * a ToolMessage with the result is appended → model is called again.
 * A ToolMessage therefore only exists if the tool really ran, so it is
 * stronger evidence than the model's *request* to call a tool.
 */
export function getToolTrace(messages) {
  const requested = new Map();
  for (const message of messages) {
    if (message?.type !== "ai") continue;
    for (const call of message.tool_calls ?? []) requested.set(call.id, call);
  }

  return messages
    .filter((message) => message?.type === "tool")
    .map((message) => {
      const call = requested.get(message.tool_call_id);
      return {
        name: message.name ?? call?.name ?? "unknown",
        args: call?.args ?? {},
        status: message.status ?? "success",
        output: typeof message.content === "string" ? message.content : JSON.stringify(message.content),
      };
    });
}

/**
 * Invoke an agent for one user prompt and return only the final answer.
 *
 * - recursionLimit caps the model⇄tool loop so a confused model cannot spin forever (cost control).
 * - the abort signal bounds total latency.
 * - only the final AI message's text is returned; raw tool calls/results stay server-side.
 */
export async function runAgent(agent, prompt, { logger = console, timeoutMs = 45_000, recursionLimit = 15, context } = {}) {
  const requestId = randomUUID().slice(0, 8);
  const startedAt = Date.now();

  let result;
  try {
    result = await agent.invoke(
      { messages: [{ role: "user", content: prompt }] },
      { recursionLimit, signal: AbortSignal.timeout(timeoutMs), ...(context ? { context } : {}) },
    );
  } catch (error) {
    throw new UpstreamError(`Agent invocation failed (request ${requestId})`, { cause: error });
  }

  const messages = result?.messages ?? [];
  const trace = getToolTrace(messages);

  logger.info(`[agent ${requestId}] finished in ${Date.now() - startedAt} ms with ${trace.length} tool call(s)`);
  trace.forEach((step, i) => {
    logger.info(redactSecrets(`[agent ${requestId}]   ${i + 1}. ${step.name}(${JSON.stringify(step.args)}) [${step.status}] → ${preview(step.output)}`));
  });

  const finalMessage = messages.at(-1);
  const text = finalMessage?.type === "ai" ? extractText(finalMessage) : "";
  if (!text) throw new UpstreamError(`Agent returned no final answer (request ${requestId})`);

  return { text, messages, trace };
}
