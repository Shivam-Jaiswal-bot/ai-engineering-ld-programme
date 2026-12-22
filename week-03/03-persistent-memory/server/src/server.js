import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createChatModel } from "./llm.js";
import { redactSecrets } from "./redact.js";
import { createLlmService } from "./services/llm.service.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
} catch (error) {
  console.error(redactSecrets(`MongoDB connection failed: ${error.name}`));
  process.exit(1);
}

const model = createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model, temperature: 0.3 });
const app = createApp({
  llm: createLlmService({ model, timeoutMs: config.timeoutMs }),
  trace: process.env.TRACE_MODEL_INPUT === "1" ? (line) => console.log(line) : undefined,
});

const server = app.listen(config.port, () => {
  console.log(`Persistent tutor on http://localhost:${config.port} (db: ${mongoose.connection.name})`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => mongoose.disconnect().then(() => process.exit(0))));
}
