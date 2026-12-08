import { once } from "node:events";

/** Start the app on a random free port, run `fn(baseUrl)`, always close. */
export async function withServer(app, fn) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

/** POST JSON (or a raw string body) and return { status, body }. */
export async function postJson(baseUrl, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

/** Logger that records lines instead of printing, so tests stay quiet but can assert on logs. */
export function captureLogger() {
  const lines = [];
  const record = (...args) => lines.push(args.map(String).join(" "));
  return { lines, log: record, info: record, warn: record, error: record };
}
