import { useState } from "react";
import { ArrowUpRight, CirclePlay, Clock3, Search } from "lucide-react";
import { identifier, type Resource, type Task } from "../packages/domain/planner.ts";
import { openVideo } from "./storage";

const stampLength = 86_400;
export function parseTimestamp(value: string) {
  const clean = value.trim();
  if (!/^\d{1,5}(?::\d{1,2}){0,2}$/.test(clean)) return null;
  const parts = clean.split(":").map(Number);
  if (parts.slice(1).some((part) => part > 59)) return null;
  const seconds = parts.reduce((total, part) => total * 60 + part, 0);
  return seconds < stampLength ? seconds : null;
}
const timestampText = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, "0");
  return minutes < 60 ? minutes + ":" + remainder
    : Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0") + ":" + remainder;
};

export function Library({ tasks, pending, save, report, selectTask }: {
  tasks: Task[]; pending: boolean; save: (task: Task, message?: string) => Promise<boolean>;
  report: (error: unknown) => void; selectTask: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const all = tasks.flatMap((task) => task.resources.map((resource) => ({ task, resource })));
  const needle = query.trim().toLocaleLowerCase();
  const rows = all.filter(({ task, resource }) => (filter === "all" || !!resource.watched === (filter === "watched")) &&
    [task.title, resource.notes, resource.url, ...(resource.timestamps ?? []).map((item) => item.label)].join(" ").toLocaleLowerCase().includes(needle));
  const active = rows.find(({ resource }) => resource.id === selected) ?? rows[0];
  function update(resource: Resource, message: string) {
    if (!active) return Promise.resolve(false);
    const { task } = active;
    return save({ ...task, resources: task.resources.map((item) => item.id === resource.id ? resource : item) }, message);
  }
  return <section className="library">
    <div className="calendar-toolbar">
      <div className="library-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)}
        aria-label="Search learning library" placeholder="Search learning library"/></div>
      <select aria-label="Filter by watch status" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">All saved</option><option value="unwatched">Unwatched</option><option value="watched">Watched</option>
      </select>
    </div>
    {!active ? <p className="empty">{all.length ? "No saved items match." : "Add a YouTube link to a task to keep it here."}</p> : <div className="library-layout">
      <div className="library-items">{rows.map(({ task, resource }) => <button className="library-item" key={resource.id}
        aria-pressed={active.resource.id === resource.id} onClick={() => setSelected(resource.id)}>
        <CirclePlay size={17}/><span><strong>{task.title}</strong><small>{resource.watched ? "Watched" : "Unwatched"} · {resource.url.includes("/playlist") ? "Playlist" : "Video"}</small></span>
      </button>)}</div>
      <div className="library-detail" key={active.resource.id}>
        <h2>{active.task.title}</h2>
        <div className="cluster"><button aria-label="Open in YouTube" onClick={() => void openVideo(active.resource.url).catch(report)}>
          Open in YouTube <ArrowUpRight size={15}/></button><button className="quiet" onClick={() => selectTask(active.task.id)}>Open task</button></div>
        <label className="check-label"><input type="checkbox" checked={!!active.resource.watched} disabled={pending}
          onChange={(event) => void update({ ...active.resource, watched: event.target.checked }, "Watch status saved.")}/> Watched</label>
        <form key={active.resource.notes} onSubmit={(event) => {
          event.preventDefault();
          const notes = String(new FormData(event.currentTarget).get("notes") ?? "").trim();
          void update({ ...active.resource, notes }, "Learning notes saved.");
        }}><label>Notes<textarea name="notes" rows={3} defaultValue={active.resource.notes} maxLength={4000}/></label>
          <button disabled={pending}>Save notes</button></form>
        {!active.resource.url.includes("/playlist") && <section className="library-bookmarks">
          <h3>Bookmarks</h3>
          {(active.resource.timestamps ?? []).map((item) => <div className="inline" key={item.id}>
            <button className="quiet" onClick={() => void openVideo(active.resource.url, item.seconds).catch(report)}>
              <Clock3 size={14}/>{timestampText(item.seconds)} · {item.label}</button>
            <button className="quiet" aria-label={"Remove bookmark " + item.label} disabled={pending} onClick={() => void update({
              ...active.resource, timestamps: active.resource.timestamps?.filter((other) => other.id !== item.id),
            }, "Bookmark removed.")}>Remove</button>
          </div>)}
          <form onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = new FormData(form);
            const seconds = parseTimestamp(String(fields.get("time") ?? ""));
            const label = String(fields.get("label") ?? "").trim();
            if (seconds === null || !label) { report("Enter a timestamp such as 4:35 and give it a name."); return; }
            if (await update({ ...active.resource, timestamps: [...(active.resource.timestamps ?? []), { id: identifier(), seconds, label }]
              .sort((a, b) => a.seconds - b.seconds) }, "Bookmark added.")) form.reset();
          }}><div className="field-pair"><label>Time<input name="time" placeholder="4:35" maxLength={11} required/></label>
            <label>Bookmark name<input name="label" maxLength={160} required/></label></div>
            <button disabled={pending}>Add bookmark</button>
          </form>
        </section>}
      </div>
    </div>}
  </section>;
}
