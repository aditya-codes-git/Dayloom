import assert from "node:assert/strict";
import test from "node:test";
import { applyCalendar, previewCalendar } from "../packages/domain/calendarImport.ts";

test("ICS import previews known timed events and ignores duplicates and unsupported events", async () => {
  const file = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:learn-1@example.com", "DTSTART:20261201T100000Z", "DTEND:20261201T104500Z",
    "SUMMARY:Study\\, take notes", "END:VEVENT",
    "BEGIN:VEVENT", "UID:all-day@example.com", "DTSTART;VALUE=DATE:20261201", "DTEND;VALUE=DATE:20261202", "END:VEVENT",
    "BEGIN:VEVENT", "UID:unresolved@example.com", "DTSTART;TZID=Invalid/Zone:20261201T100000", "DTEND;TZID=Invalid/Zone:20261201T104500", "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const preview = await previewCalendar(file);
  assert.equal(preview.skipped, 2);
  assert.equal(preview.events.length, 1);
  assert.equal(preview.events[0].title, "Study, take notes");
  assert.equal(preview.events[0].start, "2026-12-01T10:00:00.000Z");
  const first = applyCalendar([], preview.events);
  assert.equal(first.added, 1);
  assert.deepEqual(applyCalendar(first.blocks, preview.events), { blocks: first.blocks, added: 0 });
});
