import { useRef, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { applyCalendar, newCalendarEvents, previewCalendar, type CalendarPreview } from "../packages/domain/calendarImport.ts";
import type { Workspace } from "../packages/domain/planner.ts";

export function CalendarImport({ workspace, pending, save }: {
  workspace: Workspace; pending: boolean; save: (data: Workspace, message?: string) => Promise<boolean>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<CalendarPreview>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const count = preview ? newCalendarEvents(workspace.blocks, preview.events).length : 0;
  return <section className="task-group calendar-import"><h2>Calendar import</h2>
    <input type="file" accept=".ics,text/calendar" ref={input} hidden
      onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setBusy(true); setMessage(""); setPreview(undefined);
        try {
          if (file.size > 2_000_000) throw new Error("Choose an ICS file under 2 MB.");
          setPreview(await previewCalendar(await file.text()));
        } catch (error) { setMessage(error instanceof Error ? error.message : "This calendar file could not be read."); }
        finally { setBusy(false); }
      }}/>
    <button disabled={pending || busy} onClick={() => input.current?.click()}><CalendarPlus size={16}/> Choose ICS file</button>
    {message && <p role="alert" className="field-error">{message}</p>}
    {preview && <div className="import-preview">
      <p>{count} new · {preview.events.length - count} already imported · {preview.skipped} skipped</p>
      {preview.skipped > 0 && <p className="empty">Only one-time events with a start and end time are supported. Events with unresolved time zones are skipped.</p>}
      {preview.events.length > 0 && <ul>{preview.events.slice(0, 4).map((event) => <li key={event.sourceKey}>
        {event.title} · {new Date(event.start).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
      </li>)}</ul>}
      <div className="cluster"><button className="primary" disabled={pending || !count} onClick={async () => {
        const selected = applyCalendar(workspace.blocks, preview.events);
        if (await save({ ...workspace, blocks: selected.blocks }, "Calendar events imported.")) setPreview(undefined);
      }}>Import {count || ""} events</button>
        <button className="quiet" onClick={() => setPreview(undefined)}>Cancel</button></div>
    </div>}
  </section>;
}
