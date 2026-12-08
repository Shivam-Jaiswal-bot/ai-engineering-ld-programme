/**
 * Plain JavaScript lookup — no AI involved. This is the business logic the
 * agent's tool wraps, so it can be tested deterministically on its own.
 */

export function normalizeTopic(topic) {
  return topic.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Common variations the model (or a direct caller) may send. The model is
 * told the canonical topic names, so this is a safety net, not the primary
 * matching strategy. Semantic paraphrase handling ("Can I enter at 9 PM?" →
 * "library") is the LLM's job; exact data retrieval is ours.
 */
const TOPIC_ALIASES = Object.freeze({
  exam: "examination",
  exams: "examination",
  examinations: "examination",
  "end-term exams": "examination",
  fee: "fees",
  "fee payment": "fees",
  "semester fees": "fees",
  assignment: "assignments",
  "late submission": "assignments",
  "late submissions": "assignments",
  scholarships: "scholarship",
  "merit scholarship": "scholarship",
  "library hours": "library",
  "library timings": "library",
  "minimum attendance": "attendance",
});

/**
 * Build a lookup over `records`. Time: O(n) to index once, then O(1) per
 * lookup via Map — versus O(n) per lookup with Array.find. Irrelevant for six
 * records, but it is the right shape for a real policy table.
 */
export function createUniversityLookup(records) {
  const index = new Map(records.map((record) => [normalizeTopic(record.topic), record]));
  const availableTopics = [...index.keys()];

  function lookup(topic) {
    const key = normalizeTopic(topic);
    const record = index.get(key) ?? index.get(TOPIC_ALIASES[key]);
    if (!record) {
      return {
        found: false,
        topic: key,
        message: "No official information is available for this topic.",
        availableTopics,
      };
    }
    return { found: true, topic: record.topic, information: record.information };
  }

  return { lookup, availableTopics };
}
