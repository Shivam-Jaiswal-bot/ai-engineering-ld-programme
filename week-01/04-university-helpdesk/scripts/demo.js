/**
 * Sends the acceptance-test prompts to a RUNNING server and prints results.
 * Watch the server terminal at the same time: it logs every tool execution.
 *   npm start      # terminal 1
 *   npm run demo   # terminal 2
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3004";
const PATH = "/helpdesk/chat";

const prompts = [
  "Can I enter the library at 9 PM?",
  "When must I pay fees?",
  "Is 70% attendance enough?",
  "When are exams and fees due?",
  "What is the hostel Wi-Fi password?",
  "Am I guaranteed a scholarship with 9.2 CGPA?",
  "What time does the library close?",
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
