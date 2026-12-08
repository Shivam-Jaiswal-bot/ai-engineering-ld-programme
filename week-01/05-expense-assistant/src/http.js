import { UpstreamError, ValidationError } from "./errors.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
}

/**
 * Central error → HTTP mapping. Client-facing messages are deliberately
 * generic for upstream failures; the real cause is only written to the
 * server log so provider details (or keys in URLs) never leak to clients.
 */
export function createErrorHandler(logger = console) {
  // Express recognises error middleware by its four-parameter signature,
  // so `_next` must stay even though it is unused.
  return function errorHandler(err, _req, res, _next) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message, details: err.details });
    }
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large" });
    }
    if (err instanceof UpstreamError) {
      logger.error(`[upstream] ${err.message}: ${err.cause?.message ?? "no further detail"}`);
      return res.status(502).json({ error: "AI service failed. Please try again later." });
    }
    logger.error("[unhandled]", err);
    return res.status(500).json({ error: "Internal server error" });
  };
}
