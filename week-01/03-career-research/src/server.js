import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createCareerAgent, createSearchTool } from "./agent.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createChatModel } from "./llm.js";
import { createCareerService } from "./service.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const agent = createCareerAgent({
  // Slightly higher temperature than the fact-lookup agents: the roadmap and
  // project ideas benefit from some variety. Facts are still search-grounded.
  model: createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model, temperature: 0.3 }),
  tools: [createSearchTool({ apiKey: config.tavilyApiKey })],
});
const app = createApp({ careerService: createCareerService({ agent, timeoutMs: config.timeoutMs }) });

const server = app.listen(config.port, () => {
  console.log(`Career Research Assistant listening on http://localhost:${config.port}`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (LLM and Tavily keys loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
