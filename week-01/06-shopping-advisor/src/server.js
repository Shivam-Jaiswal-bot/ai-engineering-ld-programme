import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createSearchTool, createShoppingAgent } from "./agent.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { CURRENCY, PRODUCTS } from "./data.js";
import { createChatModel } from "./llm.js";
import { createChatService } from "./service.js";
import { createStoreTools } from "./tools.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const agent = createShoppingAgent({
  model: createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model }),
  tools: [...createStoreTools({ products: PRODUCTS, currency: CURRENCY }), createSearchTool({ apiKey: config.tavilyApiKey })],
});
const app = createApp({ chatService: createChatService({ agent, timeoutMs: config.timeoutMs }) });

const server = app.listen(config.port, () => {
  console.log(`Shopping Advisor Agent listening on http://localhost:${config.port}`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (LLM and Tavily keys loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
