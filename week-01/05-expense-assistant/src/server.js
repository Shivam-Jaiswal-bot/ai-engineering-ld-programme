import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { createExpenseAgent } from "./agent.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { CURRENCY, EXPENSES, MONTHLY_BUDGET } from "./data.js";
import { createExpenseStore } from "./expenses.js";
import { createChatModel } from "./llm.js";
import { createChatService } from "./service.js";
import { createExpenseTools } from "./tools.js";

loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(`Configuration error: ${error.message}`);
  process.exit(1);
}

const store = createExpenseStore(EXPENSES);
const agent = createExpenseAgent({
  model: createChatModel({ provider: config.provider, apiKey: config.apiKey, model: config.model }),
  tools: createExpenseTools({ store, budget: MONTHLY_BUDGET, currency: CURRENCY }),
});
const app = createApp({ chatService: createChatService({ agent, timeoutMs: config.timeoutMs }) });

const server = app.listen(config.port, () => {
  console.log(`Smart Expense Assistant listening on http://localhost:${config.port}`);
  console.log(`Provider: ${config.provider} | Model: ${config.model} (API key loaded, not printed)`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
