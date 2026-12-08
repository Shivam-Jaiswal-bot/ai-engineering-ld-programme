/**
 * Integration tests for the full agent loop WITHOUT network access.
 *
 * `fakeModel()` replaces Gemini with a scripted chat model, but everything
 * else is real: createAgent, the tool-execution runtime, our Zod tool and
 * our lookup. So these tests prove that when the model requests a tool, our
 * server really executes it and the final text reaches the client.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AIMessage, fakeModel } from "langchain";
import { createHelpdeskAgent } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { UNIVERSITY_INFORMATION } from "../src/data.js";
import { createUniversityLookup } from "../src/lookup.js";
import { createChatService } from "../src/service.js";
import { extractText } from "../src/text.js";
import { createUniversityTool } from "../src/tools.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

function setup(model) {
  const { lookup, availableTopics } = createUniversityLookup(UNIVERSITY_INFORMATION);
  const agent = createHelpdeskAgent({ model, tools: [createUniversityTool({ lookup, availableTopics })], availableTopics });
  const logger = captureLogger();
  const app = createApp({ chatService: createChatService({ agent, logger, timeoutMs: 5_000 }), logger });
  return { app, logger };
}

const toolCall = (topic, id) => ({ name: "get_university_information", args: { topic }, id });

/** Collect ToolMessage contents the model saw on its last call (i.e. real tool output). */
const toolOutputsSeenByModel = (model) =>
  model.calls.at(-1).messages.filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));

describe("helpdesk agent (scripted model, real tools)", () => {
  it("executes the tool and returns only the final answer", async () => {
    const model = fakeModel()
      .respondWithTools([toolCall("attendance", "c1")])
      .respond(new AIMessage("At least 75% attendance is required, so 70% is below the threshold."));
    const { app, logger } = setup(model);

    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/helpdesk/chat", { prompt: "Is 70% attendance enough?" });
      assert.equal(status, 200);
      assert.deepEqual(Object.keys(body), ["response"]);
      assert.match(body.response, /75%/);
    });

    assert.match(toolOutputsSeenByModel(model)[0].information, /minimum attendance of 75%/);
    assert.ok(logger.lines.some((l) => l.includes('get_university_information({"topic":"attendance"}) [success]')));
  });

  it("supports multiple tool calls for a multi-topic question", async () => {
    const model = fakeModel()
      .respondWithTools([toolCall("examination", "c1"), toolCall("fees", "c2")])
      .respond(new AIMessage("Exams begin December 15; fees are due December 5."));
    const { app, logger } = setup(model);

    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/helpdesk/chat", { prompt: "When are exams and fees due?" });
      assert.equal(status, 200);
    });

    const outputs = toolOutputsSeenByModel(model).map((o) => o.information);
    assert.deepEqual(outputs, [
      "End-term examinations begin on December 15.",
      "The semester fee payment deadline is December 5.",
    ]);
    assert.ok(logger.lines.some((l) => l.includes("2 tool call(s)")));
  });

  it("feeds a not-found result back to the model for missing information", async () => {
    const model = fakeModel()
      .respondWithTools([toolCall("hostel wifi", "c1")])
      .respond(new AIMessage("That information is not available from the helpdesk."));
    const { app } = setup(model);

    await withServer(app, async (url) => {
      await postJson(url, "/helpdesk/chat", { prompt: "What is the hostel Wi-Fi password?" });
    });
    assert.equal(toolOutputsSeenByModel(model)[0].found, false);
  });

  it("does not leak policy text into the system prompt (the tool must be used)", async () => {
    const model = fakeModel().respond(new AIMessage("Hello!"));
    const { app } = setup(model);
    await withServer(app, (url) => postJson(url, "/helpdesk/chat", { prompt: "hi" }));

    const system = extractText(model.calls[0].messages.find((m) => m.type === "system"));
    assert.match(system, /attendance, examination, fees/);
    for (const { information } of UNIVERSITY_INFORMATION) assert.equal(system.includes(information), false);
  });

  it("returns 502 when the model fails", async () => {
    const { app } = setup(fakeModel().alwaysThrow(new Error("503 overloaded")));
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/helpdesk/chat", { prompt: "When are exams?" });
      assert.equal(status, 502);
    });
  });

  it("returns 502 when the final answer is empty", async () => {
    const { app } = setup(fakeModel().respond(new AIMessage("")));
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/helpdesk/chat", { prompt: "When are exams?" });
      assert.equal(status, 502);
    });
  });

  it("returns 502 instead of looping forever when the model never stops calling tools", async () => {
    const model = fakeModel();
    for (let i = 0; i < 30; i += 1) model.respondWithTools([toolCall("fees", `c${i}`)]);
    const { app } = setup(model);
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/helpdesk/chat", { prompt: "fees?" });
      assert.equal(status, 502);
    });
  });

  for (const [name, payload] of [
    ["missing prompt", {}],
    ["blank prompt", { prompt: "   " }],
    ["non-string prompt", { prompt: ["fees"] }],
    ["overlong prompt", { prompt: "x".repeat(2001) }],
  ]) {
    it(`rejects ${name} with 400 before invoking the agent`, async () => {
      const model = fakeModel();
      const { app } = setup(model);
      await withServer(app, async (url) => {
        const { status } = await postJson(url, "/helpdesk/chat", payload);
        assert.equal(status, 400);
      });
      assert.equal(model.callCount, 0);
    });
  }
});
