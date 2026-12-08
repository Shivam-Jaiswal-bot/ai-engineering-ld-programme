import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { UpstreamError } from "../src/errors.js";
import { redactSecrets } from "../src/redact.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

describe("redactSecrets", () => {
  it("redacts the key OpenAI echoes back in a 401 message", () => {
    const message = "401 Incorrect API key provided: sk-proj-abc123XYZ. You can find your API key at https://platform.openai.com";
    const redacted = redactSecrets(message);
    assert.doesNotMatch(redacted, /abc123XYZ/);
    assert.match(redacted, /You can find your API key/); // the useful part survives
  });

  it("redacts Google, Tavily, URL and bearer credentials", () => {
    const text = "AIzaSyA1234567890abcdefghijklmnop tvly-dev-secret https://x.com/v1?key=SECRET&a=1 Bearer abc.def.ghi";
    const redacted = redactSecrets(text);
    for (const secret of ["SyA1234567890", "dev-secret", "SECRET", "abc.def.ghi"]) {
      assert.equal(redacted.includes(secret), false, secret);
    }
    assert.match(redacted, /&a=1/);
  });

  it("leaves ordinary text alone", () => {
    assert.equal(redactSecrets("Gemini returned an empty reply"), "Gemini returned an empty reply");
  });
});

describe("error logging", () => {
  it("never writes a provider-echoed key to the server log", async () => {
    const logger = captureLogger();
    const supportService = {
      reply: async () => {
        throw new UpstreamError("LLM request failed", { cause: new Error("401 Incorrect API key provided: sk-live-123456") });
      },
    };
    await withServer(createApp({ supportService, logger }), (url) =>
      postJson(url, "/support/reply", { customerName: "R", complaint: "x", tone: "friendly" }),
    );
    assert.ok(logger.lines.some((l) => l.includes("[upstream] LLM request failed")));
    assert.equal(logger.lines.some((l) => l.includes("sk-live-123456")), false);
  });
});
