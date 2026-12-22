import mongoose from "mongoose";
import { ConflictError, NotFoundError, UpstreamError, ValidationError } from "./errors.js";
import { redactSecrets } from "./redact.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
}

/**
 * Central error → HTTP mapping. Provider and database details are written
 * only to the server log (credentials redacted); clients get short, generic
 * messages so internals never leak.
 */
export function createErrorHandler(logger = console) {
  // Express recognises error middleware by its four-parameter signature.
  return function errorHandler(err, _req, res, _next) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message, details: err.details });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const first = Object.values(err.errors)[0];
      return res.status(400).json({ error: first?.message ?? "Invalid data", details: Object.keys(err.errors) });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ error: `Invalid value for ${err.path}`, details: [err.path] });
    }
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large" });
    }
    if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
    if (err instanceof ConflictError) return res.status(409).json({ error: err.message });
    if (err instanceof UpstreamError) {
      logger.error(redactSecrets(`[upstream] ${err.message}: ${err.cause?.message ?? "no further detail"}`));
      return res.status(502).json({ error: "AI service failed. Please try again later." });
    }
    logger.error(redactSecrets(`[server] ${err?.name ?? "Error"}: ${err?.message ?? err}`));
    return res.status(500).json({ error: "Internal server error" });
  };
}
