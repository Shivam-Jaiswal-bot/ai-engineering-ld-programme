/**
 * Sends the acceptance-test prompts to a RUNNING server and prints results.
 * Watch the server terminal: it logs every store tool and web search executed,
 * so you can confirm internal queries do NOT trigger a web search.
 *   npm start      # terminal 1
 *   npm run demo   # terminal 2
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3006";
const PATH = "/shopping/chat";

const prompts = [
  "What is the price of the MacBook Air?",
  "Which laptops are priced at or under INR 60,000?",
  "Is the Dell Inspiron available?",
  "Recommend an available laptop with at least 16GB RAM within INR 60,000.",
  "Compare the ASUS Vivobook with online prices.",
  "I need a laptop plus a mouse and keyboard, all within INR 60,000. What should I buy?",
  "What is an operating system?",
  "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?",
  "", // expect 400
];

for (const prompt of prompts) {
  try {
    const res = await fetch(`${BASE_URL}${PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const body = await res.json();
    console.log(`\n=== "${prompt}" — HTTP ${res.status}`);
    console.log(body.response ?? JSON.stringify(body));
  } catch (error) {
    console.error(`\n=== could not reach ${BASE_URL}: ${error.message}`);
    process.exitCode = 1;
    break;
  }
}
