/**
 * Deterministic guardrails for search-grounded answers.
 *
 * Prompt instructions ("only cite URLs you retrieved") reduce fabricated
 * links but cannot guarantee it. These checks run AFTER the agent, in code:
 *  - every URL in the answer must appear in an actual search result;
 *    otherwise it is replaced with a visible marker;
 *  - if no search succeeded, a disclosure is appended so the reader knows
 *    market claims are not backed by retrieved evidence.
 */

export const SEARCH_TOOL_NAME = "tavily_search";
export const REMOVED_LINK_MARKER = "[link removed: not found in search results]";

const URL_PATTERN = /https?:\/\/[^\s<>"'`)\]]+/g;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

/** Canonical form for comparison: no trailing punctuation or slash, lowercase host. */
export function canonicalUrl(url) {
  const trimmed = url.replace(TRAILING_PUNCTUATION, "");
  try {
    const parsed = new URL(trimmed);
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}`;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

function parseSearchPayload(content) {
  const text = typeof content === "string" ? content : JSON.stringify(content ?? "");
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Summarise what the search tool actually returned during this agent run.
 * Tavily reports failures as {"error": "..."} inside the tool result rather
 * than throwing, so success is judged by the presence of results.
 */
export function summarizeSearches(messages) {
  const retrievedUrls = new Set();
  let attempted = 0;
  let succeeded = 0;

  for (const message of messages) {
    if (message?.type !== "tool" || message.name !== SEARCH_TOOL_NAME) continue;
    attempted += 1;

    const payload = parseSearchPayload(message.content);
    const results = Array.isArray(payload?.results) ? payload.results : [];
    const urls = results.map((r) => r?.url).filter((u) => typeof u === "string");
    if (message.status !== "error" && !payload?.error && urls.length > 0) succeeded += 1;
    for (const url of urls) retrievedUrls.add(canonicalUrl(url));
  }

  return { attempted, succeeded, retrievedUrls };
}

/** Replace any URL in `text` that was not retrieved by search. Returns { text, removed }. */
export function enforceUrlGrounding(text, retrievedUrls) {
  const removed = [];
  const cleaned = text.replace(URL_PATTERN, (match) => {
    const url = match.replace(TRAILING_PUNCTUATION, "");
    const trailing = match.slice(url.length);
    if (retrievedUrls.has(canonicalUrl(url))) return match;
    removed.push(url);
    return `${REMOVED_LINK_MARKER}${trailing}`;
  });
  return { text: cleaned, removed };
}
