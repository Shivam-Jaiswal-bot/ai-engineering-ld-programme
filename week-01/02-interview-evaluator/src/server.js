import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createChatModel } from "./llm.js";
import { createEvaluationService } from "./service.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const app = createApp({ evaluationService: createEvaluationService({ llm, timeoutMs: config.timeoutMs }) });

const server = app.listen(config.port, () => {
  console.log(`Interview Feedback System listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.geminiModel} (API key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
