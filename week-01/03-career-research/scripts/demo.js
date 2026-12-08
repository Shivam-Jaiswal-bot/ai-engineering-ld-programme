/**
 * Sends the acceptance-test profiles to a RUNNING server and prints results.
 * Watch the server terminal: it logs every Tavily search the agent runs.
 *   npm start      # terminal 1
 *   npm run demo   # terminal 2
 *
 * To demo "search failure", restart the server with an invalid TAVILY_API_KEY
 * and run: CASE=backend npm run demo
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3003";
const PATH = "/career/analyze";

const cases = {
  frontend: { targetRole: "Frontend Developer", currentSkills: ["HTML", "CSS", "JavaScript", "React"], experienceLevel: "Fresher", location: "India" },
  backend: { targetRole: "Backend Developer", currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"], experienceLevel: "Fresher", location: "India" },
  ai: { targetRole: "AI Engineer", currentSkills: [], experienceLevel: "Fresher", location: "India" },
  location: { targetRole: "Backend Developer", currentSkills: ["Java", "Spring Boot"], experienceLevel: "Junior", location: "Berlin, Germany" },
  bonus: { targetRole: "Data Analyst", currentSkills: ["Excel", "SQL"], experienceLevel: "Fresher", location: "Bengaluru, India", weeksAvailable: 6 },
  missingRole: { currentSkills: ["Python"], experienceLevel: "Fresher", location: "India" }, // expect 400
};

const selected = process.env.CASE ? { [process.env.CASE]: cases[process.env.CASE] } : cases;

for (const [label, payload] of Object.entries(selected)) {
  try {
    const res = await fetch(`${BASE_URL}${PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    console.log(`\n=== ${label} — HTTP ${res.status}`);
    console.log("Request:", JSON.stringify(payload));
    console.log(body.response ?? JSON.stringify(body));
  } catch (error) {
    console.error(`\n=== ${label} — could not reach ${BASE_URL}: ${error.message}`);
    process.exitCode = 1;
    break;
  }
}
