/** Full agent loop offline: scripted model, real store tools, fake Tavily-shaped search tool. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AIMessage, fakeModel, tool } from "langchain";
import { z } from "zod";
import { createShoppingAgent } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { PRODUCTS } from "../src/data.js";
import { REMOVED_LINK_MARKER } from "../src/grounding.js";
import { SEARCH_FAILED_DISCLOSURE, createChatService } from "../src/service.js";
import { createStoreTools } from "../src/tools.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

const ONLINE_URL = "https://shop.example.in/asus-vivobook-16gb";

function setup(model, searchPayload = { results: [{ url: ONLINE_URL, title: "ASUS Vivobook", content: "₹52,990" }] }) {
  const searches = [];
  const search = tool(
    async ({ query }) => {
      searches.push(query);
      return JSON.stringify(searchPayload);
    },
    { name: "tavily_search", description: "Search the web.", schema: z.object({ query: z.string() }) },
  );
  const agent = createShoppingAgent({ model, tools: [...createStoreTools({ products: PRODUCTS }), search] });
  const logger = captureLogger();
  const app = createApp({ chatService: createChatService({ agent, logger, timeoutMs: 5_000 }), logger });
  return { app, searches, logger };
}

const toolOutputs = (model) =>
  model.calls.at(-1).messages.filter((m) => m.type === "tool").map((m) => m.content);

describe("shopping agent (scripted model, real store tools)", () => {
  it("answers an internal query from store tools without web search or disclosure", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "search_product", args: { productName: "MacBook Air" }, id: "c1" }])
      .respond(new AIMessage("Our store: the MacBook Air costs INR 90,000."));
    const { app, searches } = setup(model);

    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/shopping/chat", { prompt: "Price of MacBook Air?" });
      assert.equal(status, 200);
      assert.equal(body.response, "Our store: the MacBook Air costs INR 90,000.");
    });
    assert.equal(searches.length, 0);
    assert.equal(JSON.parse(toolOutputs(model)[0]).product.price, 90000);
  });

  it("coordinates an internal lookup with web search for a comparison", async () => {
    const model = fakeModel()
      .respondWithTools([
        { name: "search_product", args: { productName: "ASUS Vivobook" }, id: "c1" },
        { name: "tavily_search", args: { query: "ASUS Vivobook 16GB price India" }, id: "c2" },
      ])
      .respond(new AIMessage(`Our store: INR 55,000.\nOnline: about INR 52,990 (${ONLINE_URL}). Approximate, not like-for-like.`));
    const { app, searches, logger } = setup(model);

    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/shopping/chat", { prompt: "Compare ASUS Vivobook with online prices" });
      assert.ok(body.response.includes(ONLINE_URL));
      assert.ok(!body.response.includes(SEARCH_FAILED_DISCLOSURE));
    });
    assert.equal(searches.length, 1);
    assert.ok(logger.lines.some((l) => l.includes("search_product(") && l.includes("[success]")));
    assert.ok(logger.lines.some((l) => l.includes("tavily_search(") && l.includes("[success]")));
  });

  it("strips a fabricated price link", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "tavily_search", args: { query: "vivobook price" }, id: "c1" }])
      .respond(new AIMessage(`Online: ${ONLINE_URL} and https://fake-deals.example.com/vivobook`));
    const { app } = setup(model);
    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/shopping/chat", { prompt: "Compare online" });
      assert.ok(body.response.includes(ONLINE_URL));
      assert.ok(body.response.includes(REMOVED_LINK_MARKER));
    });
  });

  it("discloses when the web search fails", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "tavily_search", args: { query: "vivobook price" }, id: "c1" }])
      .respond(new AIMessage("Our store: INR 55,000. I could not retrieve online prices."));
    const { app } = setup(model, { error: "network error" });
    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/shopping/chat", { prompt: "Compare ASUS online" });
      assert.ok(body.response.endsWith(SEARCH_FAILED_DISCLOSURE));
    });
  });

  it("answers general questions directly (no tools required)", async () => {
    const model = fakeModel().respond(new AIMessage("An operating system manages hardware and software resources."));
    const { app, logger } = setup(model);
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/shopping/chat", { prompt: "What is an operating system?" });
      assert.equal(status, 200);
    });
    assert.ok(logger.lines.some((l) => l.includes("0 tool call(s)")));
  });

  it("returns 502 on model failure and 400 on invalid input", async () => {
    const { app } = setup(fakeModel().alwaysThrow(new Error("down")));
    await withServer(app, async (url) => {
      assert.equal((await postJson(url, "/shopping/chat", { prompt: "hi" })).status, 502);
      assert.equal((await postJson(url, "/shopping/chat", { prompt: "" })).status, 400);
      assert.equal((await postJson(url, "/shopping/chat", { query: "hi" })).status, 400);
    });
  });
});
