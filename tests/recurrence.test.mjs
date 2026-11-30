import assert from "node:assert/strict";
import test from "node:test";
import { newTask, newWorkspace } from "../packages/domain/planner.ts";
import { nextOccurrence, toggleTaskCompletion } from "../packages/domain/recurrence.ts";

test("weekday recurrence skips Saturday and Sunday, and after-completion uses completion date", () => {
  assert.equal(nextOccurrence("weekdays", "2026-12-04", "2026-12-04"), "2026-12-07");
  assert.equal(nextOccurrence("weekly", "2026-11-23", "2026-12-01"), "2026-12-07");
  assert.equal(nextOccurrence("after-3-days", "2026-12-01", "2026-12-07"), "2026-12-10");
});

test("completing and reopening an occurrence does not duplicate its successor", () => {
  const original = { ...newTask("Read", null, "2026-12-01"), due: "2026-12-03", repeat: "weekly" };
  const now = new Date(2026, 11, 1, 10);
  const first = toggleTaskCompletion({ ...newWorkspace(), tasks: [original] }, original, now);
  assert.equal(first.tasks[1].planned, "2026-12-08");
  assert.equal(first.tasks[1].due, "2026-12-10");
  const reopened = toggleTaskCompletion(first, first.tasks[0], now);
  assert.equal(toggleTaskCompletion(reopened, reopened.tasks[0], now).tasks.length, 2);
});
