import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createHelpdeskAgent } from "./agent.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { UNIVERSITY_INFORMATION } from "./data.js";
import { createChatModel } from "./llm.js";
import { createUniversityLookup } from "./lookup.js";
import { createChatService } from "./service.js";
import { createUniversityTool } from "./tools.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

// Composition root: everything is created once here and reused per request.
const { lookup, availableTopics } = createUniversityLookup(UNIVERSITY_INFORMATION);
const agent = createHelpdeskAgent({
  model: createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model }),
  tools: [createUniversityTool({ lookup, availableTopics })],
  availableTopics,
});
const app = createApp({ chatService: createChatService({ agent, timeoutMs: config.timeoutMs }) });

const server = app.listen(config.port, () => {
  console.log(`University Helpdesk Agent listening on http://localhost:${config.port}`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (API key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
