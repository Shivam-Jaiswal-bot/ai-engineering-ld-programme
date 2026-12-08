/**
 * Company policy lives in data, separate from the prompt template and from
 * user input, so support managers can update it without touching code paths.
 */
export const COMPANY_POLICIES = Object.freeze([
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "Damaged products are eligible for replacement after verification.",
  "Orders may be cancelled only before shipment.",
]);

/** Tone changes *style only*; policy facts must stay identical across tones. */
export const TONE_GUIDANCE = Object.freeze({
  professional: "Courteous, clear and formal. Avoid slang and exclamation marks.",
  friendly: "Warm and conversational, while staying respectful and accurate.",
  apologetic: "Open with a sincere apology and acknowledge the inconvenience before explaining the policy.",
});

export const SUPPORTED_TONES = Object.freeze(Object.keys(TONE_GUIDANCE));
