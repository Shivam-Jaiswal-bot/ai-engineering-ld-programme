import { UpstreamError } from "./errors.js";
import { COMPANY_POLICIES, TONE_GUIDANCE } from "./policies.js";
import { buildSystemInstruction, buildUserContent } from "./prompt.js";

/**
 * Domain service: turns a validated support request into a reply draft.
 * It knows nothing about HTTP and nothing about which SDK is used —
 * `generate` is injected, which is what makes it testable offline.
 */
export function createSupportService({ generate, policies = COMPANY_POLICIES }) {
  return {
    async reply({ customerName, complaint, tone }) {
      const systemInstruction = buildSystemInstruction(policies, TONE_GUIDANCE, tone);
      const userContent = buildUserContent({ customerName, complaint });

      let text;
      try {
        text = await generate({ systemInstruction, userContent });
      } catch (error) {
        throw new UpstreamError("Gemini request failed", { cause: error });
      }

      const reply = typeof text === "string" ? text.trim() : "";
      if (!reply) throw new UpstreamError("Gemini returned an empty reply");
      return reply;
    },
  };
}
