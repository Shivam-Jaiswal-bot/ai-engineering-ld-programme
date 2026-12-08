import { ValidationError } from "./errors.js";

/**
 * Parse `body` with a Zod schema. On failure, collect *every* field problem
 * (not just the first) so the client can fix the request in one round trip.
 */
export function parseRequest(schema, body) {
  const result = schema.safeParse(body);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => {
    const field = issue.path.length ? issue.path.join(".") : "body";
    return `${field}: ${issue.message}`;
  });
  throw new ValidationError("Invalid request", details);
}
