import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { UNIVERSITY_INFORMATION } from "../src/data.js";
import { createUniversityLookup, normalizeTopic } from "../src/lookup.js";
import { createUniversityTool } from "../src/tools.js";

const { lookup, availableTopics } = createUniversityLookup(UNIVERSITY_INFORMATION);

describe("lookup (plain JavaScript, no AI)", () => {
  it("finds an exact topic", () => {
    assert.deepEqual(lookup("fees"), {
      found: true,
      topic: "fees",
      information: "The semester fee payment deadline is December 5.",
    });
  });

  it("normalises case and extra whitespace", () => {
    assert.equal(lookup("  LIBRARY ").found, true);
    assert.equal(normalizeTopic("  Late   Submission "), "late submission");
  });

  it("resolves common aliases", () => {
    assert.equal(lookup("exams").topic, "examination");
    assert.equal(lookup("Late submissions").topic, "assignments");
  });

  it("returns a structured not-found result for unknown topics", () => {
    const result = lookup("hostel wifi password");
    assert.equal(result.found, false);
    assert.deepEqual(result.availableTopics, availableTopics);
    assert.equal("information" in result, false);
  });

  it("answers from whatever data it is given (no retraining needed)", () => {
    const updated = createUniversityLookup([{ topic: "library", information: "Open 24 hours during exams." }]);
    assert.equal(updated.lookup("library").information, "Open 24 hours during exams.");
  });
});

describe("get_university_information tool", () => {
  const universityTool = createUniversityTool({ lookup, availableTopics });

  it("exposes a clear name and lists known topics in its description", () => {
    assert.equal(universityTool.name, "get_university_information");
    for (const topic of availableTopics) assert.match(universityTool.description, new RegExp(topic));
  });

  it("returns JSON for a valid topic", async () => {
    const output = JSON.parse(await universityTool.invoke({ topic: "attendance" }));
    assert.match(output.information, /75%/);
  });

  it("returns not-found JSON for an unknown topic", async () => {
    const output = JSON.parse(await universityTool.invoke({ topic: "hostel" }));
    assert.equal(output.found, false);
  });

  it("rejects arguments that violate the Zod schema", async () => {
    await assert.rejects(universityTool.invoke({ topic: 42 }));
    await assert.rejects(universityTool.invoke({ topic: "   " }));
    await assert.rejects(universityTool.invoke({}));
  });
});
