/**
 * Offline evidence: what does the MODEL actually receive in each memory stage?
 * Uses a fake model and SYNTHETIC prompts; no API key, no network.
 *
 *   npm run trace -w @week-03/memory-tutor-server
 */
import { createMemory } from "../src/memory/index.js";
import { createLlmService } from "../src/services/llm.service.js";
import { createTutorService } from "../src/services/tutor.service.js";

const fakeModel = {
  async invoke(messages) {
    const said = messages.filter((m) => m.role === "user").map((m) => m.content).join(" | ");
    const lang = /preferred language is (\w+)/.exec(said)?.[1];
    return { text: lang ? `You said ${lang}.` : "I don't know your preferred language." };
  },
};

const script = [
  ["chat-A", "My preferred language is JavaScript."],
  ["chat-B", "My preferred language is Python."],
  ["chat-A", "Which language do I prefer?"],
  ["chat-B", "Which language do I prefer?"],
];

for (const mode of ["stateless", "array", "map"]) {
  console.log(`\n=== MEMORY_MODE=${mode} ===`);
  const tutor = createTutorService({
    llm: createLlmService({ model: fakeModel }),
    memory: createMemory(mode),
    trace: (line) => console.log(`  ${line.replace("[model input] ", "model sees ")}`),
  });
  for (const [id, prompt] of script) {
    const reply = await tutor.chat(id, prompt);
    console.log(`  ${id}: "${prompt}" → "${reply}"`);
  }
}
