import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createGeminiGenerator } from "./llm.js";
import { createSupportService } from "./service.js";

// Load this assignment's .env regardless of the directory npm is run from.
loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const generate = createGeminiGenerator({
  apiKey: config.geminiApiKey,
  model: config.geminiModel,
  timeoutMs: config.timeoutMs,
});
const app = createApp({ supportService: createSupportService({ generate }) });

const server = app.listen(config.port, () => {
  console.log(`Customer Support Assistant listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.geminiModel} (API key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
