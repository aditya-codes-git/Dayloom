import { identifier, type Block } from "./planner.ts";

type PreviewEvent = { sourceKey: string; title: string; start: string; end: string; zone: string };
export interface CalendarPreview { events: PreviewEvent[]; skipped: number }

export async function previewCalendar(raw: string): Promise<CalendarPreview> {
  const { default: ICAL } = await import("ical.js");
  const root = new ICAL.Component(ICAL.parse(raw));
  if (root.name !== "vcalendar") throw new Error("This file does not contain an iCalendar.");
  const components = root.getAllSubcomponents("vevent");
  if (components.length > 2500) throw new Error("Choose a calendar with at most 2,500 events.");
  const result = new Map<string, PreviewEvent>();
  let skipped = 0;
  const timezones = new Map(root.getAllSubcomponents("vtimezone").map((component) => [
    String(component.getFirstPropertyValue("tzid")), new ICAL.Timezone({ component }),
  ]));
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  for (const component of components) {
    try {
      const event = new ICAL.Event(component);
      if (!event.uid || !event.startDate || event.startDate.isDate || event.isRecurring() || event.isRecurrenceException()
        || component.getFirstPropertyValue("status") === "CANCELLED") { skipped++; continue; }
      function withZone(time: typeof event.startDate, field: string) {
        const tzid = component.getFirstProperty(field)?.getParameter("tzid");
        if (typeof tzid !== "string") return time;
        const zone = timezones.get(tzid);
        if (!zone) throw new Error("Calendar time zone is missing.");
        const fixed = time.clone();
        fixed.zone = zone;
        return fixed;
      }
      const startTime = withZone(event.startDate, "dtstart");
      const endTime = component.hasProperty("dtend") ? withZone(event.endDate, "dtend") : (() => {
        const result = startTime.clone(); result.addDuration(event.duration); return result;
      })();
      const start = startTime.toJSDate();
      const end = endTime.toJSDate();
      if (!(start < end)) { skipped++; continue; }
      const key = event.uid.trim();
      if (!key || key.length > 512 || result.has(key)) { skipped++; continue; }
      result.set(key, { sourceKey: key, title: (event.summary?.trim() || "Calendar event").slice(0, 240),
        start: start.toISOString(), end: end.toISOString(),
        zone: startTime.zone.tzid === "floating" ? browserZone : startTime.zone.tzid });
    } catch { skipped++; }
  }
  return { events: [...result.values()].sort((a, b) => a.start.localeCompare(b.start)), skipped };
}

export function applyCalendar(blocks: Block[], events: PreviewEvent[]): { blocks: Block[]; added: number } {
  const additions = newCalendarEvents(blocks, events).map((event) => ({ ...event, id: identifier(), taskId: null }));
  return { blocks: [...blocks, ...additions], added: additions.length };
}

export function newCalendarEvents(blocks: Block[], events: PreviewEvent[]) {
  const known = new Set(blocks.flatMap((block) => block.sourceKey ? [block.sourceKey] : []));
  return events.filter((event) => !known.has(event.sourceKey));
}
