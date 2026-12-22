import { ValidationError } from "../errors.js";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict 24-hex check (mongoose.isValidObjectId also accepts any 12-char string). */
export function requireObjectId(value, field = "id") {
  if (typeof value !== "string" || !OBJECT_ID.test(value)) {
    throw new ValidationError(`A valid ${field} is required`, [field]);
  }
  return value;
}

export function optionalUuid(value, field) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !UUID.test(value)) throw new ValidationError(`${field} must be a UUID`, [field]);
  return value;
}

/** Express param middleware: reject malformed :id before any query. */
export function validateIdParam(_req, _res, next, id) {
  requireObjectId(id, "id");
  next();
}
