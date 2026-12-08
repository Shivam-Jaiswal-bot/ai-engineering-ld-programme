import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { createSupportService } from "../src/service.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

const VALID = { customerName: "Rahul", complaint: "I received a damaged product yesterday.", tone: "professional" };

/** Build an app whose "Gemini" is a scripted fake; records what it was sent. */
function setup(generateImpl = async () => "Dear Rahul, ...") {
  const calls = [];
  const generate = async (args) => {
    calls.push(args);
    return generateImpl(args);
  };
  const logger = captureLogger();
  const app = createApp({ supportService: createSupportService({ generate }), logger });
  return { app, calls, logger };
}

describe("POST /support/reply", () => {
  it("returns 200 with only the generated text in `response`", async () => {
    const { app, calls } = setup(async () => "  Dear Rahul, replacement after verification.  ");
    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/support/reply", VALID);
      assert.equal(status, 200);
      assert.deepEqual(body, { response: "Dear Rahul, replacement after verification." });
    });
    assert.equal(calls.length, 1);
    assert.match(calls[0].systemInstruction, /TONE: professional/);
    assert.match(calls[0].userContent, /damaged product/);
  });

  it("accepts tones case-insensitively", async () => {
    const { app, calls } = setup();
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/support/reply", { ...VALID, tone: "  Friendly " });
      assert.equal(status, 200);
    });
    assert.match(calls[0].systemInstruction, /TONE: friendly/);
  });

  const invalidCases = [
    ["empty complaint", { ...VALID, complaint: "" }, /complaint/],
    ["whitespace-only complaint", { ...VALID, complaint: "   " }, /complaint/],
    ["missing customerName", { complaint: VALID.complaint, tone: "friendly" }, /customerName/],
    ["non-string complaint", { ...VALID, complaint: 42 }, /complaint/],
    ["unsupported tone", { ...VALID, tone: "angry" }, /tone must be one of/],
    ["overlong complaint", { ...VALID, complaint: "x".repeat(2001) }, /at most 2000/],
  ];
  for (const [name, payload, detailPattern] of invalidCases) {
    it(`rejects ${name} with 400 and never calls the model`, async () => {
      const { app, calls } = setup();
      await withServer(app, async (url) => {
        const { status, body } = await postJson(url, "/support/reply", payload);
        assert.equal(status, 400);
        assert.ok(body.details.some((d) => detailPattern.test(d)), JSON.stringify(body));
      });
      assert.equal(calls.length, 0);
    });
  }

  it("reports every invalid field at once", async () => {
    const { app } = setup();
    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/support/reply", {});
      assert.equal(body.details.length, 3);
    });
  });

  it("rejects malformed JSON with 400", async () => {
    const { app } = setup();
    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/support/reply", "{not json");
      assert.equal(status, 400);
      assert.match(body.error, /valid JSON/);
    });
  });

  it("returns a generic 502 when Gemini throws, logging the cause server-side", async () => {
    const { app, logger } = setup(async () => {
      throw new Error("quota exceeded");
    });
    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/support/reply", VALID);
      assert.equal(status, 502);
      assert.doesNotMatch(body.error, /quota/);
    });
    assert.ok(logger.lines.some((l) => l.includes("quota exceeded")));
  });

  it("returns 502 when Gemini returns empty text", async () => {
    const { app } = setup(async () => "   ");
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/support/reply", VALID);
      assert.equal(status, 502);
    });
  });

  it("returns JSON 404 for unknown routes", async () => {
    const { app } = setup();
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/nope", {});
      assert.equal(status, 404);
    });
  });
});
