import assert from "node:assert/strict";
import test from "node:test";
import { dateKey, moveBlock, newTask, onDay, weekStart, youtubeLink } from "../packages/domain/planner.ts";

test("a block move preserves duration and has no effect on deadline or planned day", () => {
  const task = { ...newTask("Study", null, "2026-11-30"), due: "2026-12-04" };
  const block = { id: "block", taskId: task.id, title: "", zone: "Asia/Kolkata",
    start: new Date("2026-11-30T09:00").toISOString(), end: new Date("2026-11-30T10:30").toISOString() };
  const moved = moveBlock(block, "2026-12-01", 15);
  assert.equal(Date.parse(moved.end) - Date.parse(moved.start), 90 * 60_000);
  assert.ok(onDay(moved, "2026-12-01"));
  assert.equal(task.due, "2026-12-04");
  assert.equal(task.planned, "2026-11-30");
});
test("week starts Monday across month boundaries", () => {
  assert.equal(weekStart("2026-12-01"), "2026-11-30");
  assert.equal(dateKey(new Date(2026, 11, 1, 23)), "2026-12-01");
});
test("YouTube links are canonicalized and arbitrary domains rejected", () => {
  assert.equal(youtubeLink("https://youtu.be/dQw4w9WgXcQ?si=xyz"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(youtubeLink("https://www.youtube.com/playlist?list=PL_example"), "https://www.youtube.com/playlist?list=PL_example");
  assert.equal(youtubeLink("https://www.youtube.com.evil.test/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(youtubeLink("https://user@www.youtube.com/watch?v=dQw4w9WgXcQ"), null);
});
