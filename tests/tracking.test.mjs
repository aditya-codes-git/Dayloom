import assert from "node:assert/strict";
import test from "node:test";
import { newWorkspace } from "../packages/domain/planner.ts";
import { focusSeconds, habitComplete, logHabitAmount, pauseFocus, resumeFocus, weeklyReview } from "../packages/domain/tracking.ts";

test("a restored running timer catches up and excludes paused time", () => {
  const started = { taskId: "task", title: "Read", day: "2026-11-30", elapsedSeconds: 0, runningSince: 1000 };
  const paused = pauseFocus(started, 61_000);
  assert.equal(focusSeconds(paused, 301_000), 60);
  const resumed = resumeFocus(paused, 301_000);
  assert.equal(focusSeconds(JSON.parse(JSON.stringify(resumed)), 331_000), 90);
  assert.equal(focusSeconds(resumed, 291_000), 60);
});

test("numeric habits distinguish unlogged, zero, incomplete and at goal", () => {
  const day = "2026-11-30";
  const habit = { id: "habit", name: "Read", days: [], target: 20, unit: "pages" };
  assert.equal(logHabitAmount(habit, day, 0).amounts[day], 0);
  assert.equal(habitComplete(logHabitAmount(habit, day, 19.5), day), false);
  const completed = logHabitAmount(habit, day, 20);
  assert.equal(habitComplete(completed, day), true);
  assert.equal(day in logHabitAmount(completed, day, null).amounts, false);
  assert.throws(() => logHabitAmount(habit, day, -1));
});

test("weekly review allocates overnight planned time by day and keeps actual time separate", () => {
  const data = newWorkspace();
  data.blocks = [
    { id: "1", taskId: "task", title: "", start: new Date("2026-11-30T23:00").toISOString(),
      end: new Date("2026-12-01T00:30").toISOString(), zone: "UTC" },
    { id: "2", taskId: null, title: "Event", start: new Date("2026-12-01T08:00").toISOString(),
      end: new Date("2026-12-01T12:00").toISOString(), zone: "UTC" },
  ];
  data.focusSessions = [{ id: "session", taskId: "task", title: "Read", day: "2026-11-30", seconds: 2500 }];
  const week = weeklyReview(data, "2026-12-01");
  assert.equal(week[0].key, "2026-11-30");
  assert.equal(week[0].plannedSeconds, 3600);
  assert.equal(week[0].recordedSeconds, 2500);
  assert.equal(week[1].plannedSeconds, 1800);
  assert.equal(week[1].recordedSeconds, 0);
});
