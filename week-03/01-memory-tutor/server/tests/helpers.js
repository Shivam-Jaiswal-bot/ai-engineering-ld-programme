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

/** Send JSON and return { status, body } (body is null for 204 / non-JSON). */
export async function request(baseUrl, method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
}

/** Logger that records lines instead of printing. */
export function captureLogger() {
  const lines = [];
  const record = (...args) => lines.push(args.map(String).join(" "));
  return { lines, log: record, info: record, warn: record, error: record };
}

/**
 * Scripted fake chat model: records every message array it receives and
 * replies with the next scripted value. A value that is an Error is thrown,
 * simulating a provider failure. No network, no API key.
 */
export function fakeModel(replies = ["Fake model reply"]) {
  const calls = [];
  let i = 0;
  return {
    calls,
    async invoke(messages) {
      calls.push(messages);
      const reply = replies[Math.min(i++, replies.length - 1)];
      if (reply instanceof Error) throw reply;
      return { text: reply };
    },
  };
}

