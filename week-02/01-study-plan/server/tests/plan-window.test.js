import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ValidationError } from "../src/errors.js";
import { inclusiveDays, MAX_PLAN_DAYS, planWindow } from "../src/lib/plan-window.js";

const NOW = new Date("2026-12-22T15:30:00Z");
const plusDays = (n, time = "T00:00:00Z") => new Date(`${new Date(Date.UTC(2026, 11, 22 + n)).toISOString().slice(0, 10)}${time}`);

describe("inclusive UTC calendar days", () => {
  test("deadline four days after today → 5 days, 7.5 h at 1.5 h/day", () => {
    assert.deepEqual(planWindow({ deadline: plusDays(4), hoursPerDay: 1.5 }, NOW), { days: 5, availableHours: 7.5 });
  });

  test("deadline today → one-day plan", () => {
    assert.equal(inclusiveDays(plusDays(0), NOW), 1);
  });

  test("time of day is ignored on both sides", () => {
    assert.equal(inclusiveDays(plusDays(1, "T00:00:01Z"), new Date("2026-12-22T23:59:59Z")), 2);
    assert.equal(inclusiveDays(plusDays(1, "T23:59:59Z"), new Date("2026-12-22T00:00:00Z")), 2);
  });

  test("month and year boundaries", () => {
    assert.equal(inclusiveDays(new Date("2027-01-02T00:00:00Z"), new Date("2026-12-31T08:00:00Z")), 3);
  });

  test("past deadline is rejected", () => {
    assert.throws(() => planWindow({ deadline: plusDays(-1), hoursPerDay: 2 }, NOW), ValidationError);
  });

  test(`${MAX_PLAN_DAYS} days allowed, ${MAX_PLAN_DAYS + 1} rejected`, () => {
    assert.equal(planWindow({ deadline: plusDays(MAX_PLAN_DAYS - 1), hoursPerDay: 1 }, NOW).days, MAX_PLAN_DAYS);
    assert.throws(() => planWindow({ deadline: plusDays(MAX_PLAN_DAYS), hoursPerDay: 1 }, NOW), /up to 30 days/);
  });

  test("invalid deadline is a validation error, not NaN days", () => {
    assert.throws(() => planWindow({ deadline: "not-a-date", hoursPerDay: 1 }, NOW), ValidationError);
  });

  test("fractional budgets are rounded to 2 decimals", () => {
    assert.equal(planWindow({ deadline: plusDays(2), hoursPerDay: 0.7 }, NOW).availableHours, 2.1);
  });
});
