import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createChatModel } from "./llm.js";
import { createMemory } from "./memory/index.js";
import { createLlmService } from "./services/llm.service.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const model = createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model, temperature: 0.3 });
const app = createApp({
  llm: createLlmService({ model, timeoutMs: config.timeoutMs }),
  memory: createMemory(config.memoryMode),
  trace: process.env.TRACE_MODEL_INPUT === "1" ? (line) => console.log(line) : undefined,
});

const server = app.listen(config.port, () => {
  console.log(`Coding tutor on http://localhost:${config.port} (memory: ${config.memoryMode}, in RAM — cleared on restart)`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
