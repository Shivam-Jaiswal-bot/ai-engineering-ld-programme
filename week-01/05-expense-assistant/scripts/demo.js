/**
 * Sends the acceptance-test prompts to a RUNNING server and prints results.
 * Watch the server terminal at the same time: it logs every tool execution.
 *   npm start      # terminal 1
 *   npm run demo   # terminal 2
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3005";
const PATH = "/expenses/chat";

const cases = [
  { prompt: "How much have I spent?" },
  { prompt: "How much did I spend on food?" },
  { prompt: "Which category is highest?" },
  { prompt: "How much budget remains?" },
  { prompt: "Can I spend another INR 8,000?" },
  { prompt: "How can I reduce expenses?" },
  { prompt: "How much did I spend on rent?" },
  { prompt: "Where am I spending the most money and how much budget is left?" },
  // Bonus: write without and with explicit authorisation.
  { prompt: "Add an expense of INR 500 for food." },
  { prompt: "Add an expense of INR 500 for food.", authorizeWrites: true },
  { prompt: "" }, // expect 400
];

for (const payload of cases) {
  try {
    const res = await fetch(`${BASE_URL}${PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    const flag = payload.authorizeWrites ? " [authorizeWrites: true]" : "";
    console.log(`\n=== "${payload.prompt}"${flag} — HTTP ${res.status}`);
    console.log(body.response ?? JSON.stringify(body));
  } catch (error) {
    console.error(`\n=== could not reach ${BASE_URL}: ${error.message}`);
    process.exitCode = 1;
    break;
  }
}
