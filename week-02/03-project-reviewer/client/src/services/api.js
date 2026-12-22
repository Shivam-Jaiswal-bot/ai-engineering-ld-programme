const base = import.meta.env.VITE_API_URL || "/api";

/** Error carrying the HTTP status, so the UI can react to 409 vs 502. */
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError("Cannot reach the Project Reviewer API. Is the server running?", 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || "Request failed", res.status);
  return data;
}
