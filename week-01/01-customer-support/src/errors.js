/**
 * Typed errors let the HTTP layer map failures to status codes in one place
 * (see http.js) instead of sprinkling res.status() calls through the code.
 */

/** Client sent bad input → HTTP 400. Raised *before* any paid model call. */
export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = "ValidationError";
    this.details = details;
  }
}

/** The model/provider failed or returned nothing usable → HTTP 502. */
export class UpstreamError extends Error {
  constructor(message = "AI service failed", options = {}) {
    super(message, options);
    this.name = "UpstreamError";
  }
}
