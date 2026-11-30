import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "./storage";
import { shiftDays, type Task, type Workspace } from "../packages/domain/planner.ts";

export interface Slot { taskId: string; startMinute: number; durationMinutes: number }
const localMinute = (stamp: number) => new Date(stamp).getHours() * 60 + new Date(stamp).getMinutes();
export function slotTime(day: string, minute: number) {
  const date = new Date(day + "T00:00:00");
  date.setHours(0, minute, 0, 0);
  return date;
}

export function DayPlan({ day, tasks, workspace, apply }: {
  day: string; tasks: Task[]; workspace: Workspace; apply: (slots: Slot[]) => Promise<void>;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const format = (minute: number) => slotTime(day, minute).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const group = tasks.slice(0, 16);
  async function request() {
    if (!chosen.length) return;
    setBusy(true); setError(""); setSlots([]);
    const start = +slotTime(day, 0);
    const end = +slotTime(shiftDays(day, 1), 0);
    const intervals = workspace.blocks
      .map((block) => [Math.max(start, Date.parse(block.start)), Math.min(end, Date.parse(block.end))])
      .filter(([from, to]) => from < to)
      .map(([from, to]) => [localMinute(from), to === end ? 1440 : localMinute(to)])
      .filter(([from, to]) => from < to);
    try {
      const result = await invoke<Slot[]>("groq_day_plan", {
        tasks: group.filter((task) => chosen.includes(task.id)).map(({ id, title, priority, due }) => ({ id, title, priority, due })),
        busy: intervals, day, zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setSlots(result);
    } catch (failure) { setError(String(failure)); }
    finally { setBusy(false); }
  }
  return <div className="ai-proposal">
    <p>Groq will receive the selected tasks’ titles, deadlines and priorities, plus busy times without event names. Suggestions fit between 9 AM and 5 PM.</p>
    {!group.length && <p className="empty">No unscheduled tasks are available.</p>}
    <div className="plan-options">
      {group.map((task) => <label className="check-label" key={task.id}>
        <input type="checkbox" disabled={busy} checked={chosen.includes(task.id)} onChange={(event) => {
          setChosen((previous) => event.target.checked ? [...previous, task.id] : previous.filter((id) => id !== task.id));
          setSlots([]);
        }}/>{task.title}</label>)}
    </div>
    {slots.length > 0 && <ul className="plan-result">{slots.map((slot) => <li key={slot.taskId}>
      {format(slot.startMinute)} – {format(slot.startMinute + slot.durationMinutes)} · {group.find((task) => task.id === slot.taskId)?.title}
      <button type="button" className="quiet" aria-label={"Remove suggestion for " + (group.find((task) => task.id === slot.taskId)?.title ?? "task")} disabled={busy}
        onClick={() => setSlots((all) => all.filter((item) => item.taskId !== slot.taskId))}>Remove</button>
    </li>)}</ul>}
    {error && <p role="alert" className="field-error">{error}</p>}
    <div className="form-actions"><button type="button" disabled={busy || !chosen.length} onClick={() => void request()}>
      {busy ? "Working…" : "Ask Groq"}</button>
      <button type="button" className="primary" disabled={busy || !slots.length} onClick={async () => {
        setBusy(true); setError("");
        try { await apply(slots); }
        catch (failure) { setError(String(failure)); }
        finally { setBusy(false); }
      }}>Add blocks</button></div>
  </div>;
}

export function GroqSettings() {
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (desktop) void invoke<boolean>("groq_configured").then(setConfigured).catch((error) => setMessage(String(error)));
  }, []);
  async function action(name: string, success: string, args?: Record<string, unknown>) {
    setBusy(true); setMessage("");
    try {
      await invoke(name, args);
      setConfigured(await invoke<boolean>("groq_configured"));
      setMessage(success);
      return true;
    } catch (error) { setMessage(String(error)); return false; }
    finally { setBusy(false); }
  }
  return <section className="task-group groq-settings"><h2>Groq AI</h2>
    {!desktop ? <p className="empty">Groq settings are available in the Windows app.</p> : <>
      <p className="empty">{configured ? "A Groq key is saved for this Windows user." : "Add your own Groq API key to enable suggestions."}</p>
      <form onSubmit={async (event) => {
        event.preventDefault(); const form = event.currentTarget;
        const key = String(new FormData(form).get("key") ?? "");
        if (await action("save_groq_key", "Groq key saved.", { key })) form.reset();
      }}><label>{configured ? "Replace API key" : "Groq API key"}<input name="key" type="password" autoComplete="off" required maxLength={256}/></label>
        <div className="cluster"><button disabled={busy}>Save key</button>
          <button type="button" disabled={busy || !configured} onClick={() => void action("test_groq_key", "Groq confirmed the key and model.")}>Test connection</button>
          <button type="button" className="quiet" disabled={busy || !configured} onClick={() => void action("clear_groq_key", "Groq key cleared.")}>Clear</button></div>
      </form>
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}

export function Breakdown({ title, notes, apply }: { title: string; notes: string; apply: (rows: string[]) => Promise<void> }) {
  const [include, setInclude] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<{ label: string; selected: boolean }[]>([]);
  return <div className="ai-proposal">
    <p>Groq will receive this task’s title{include ? " and notes" : ""}. Review the suggestions before adding them.</p>
    {notes && <label className="check-label"><input type="checkbox" checked={include} disabled={pending}
      onChange={(event) => setInclude(event.target.checked)}/> Include task notes</label>}
    {items.map((item, index) => <div className="inline" key={index}>
      <input type="checkbox" aria-label={"Include item " + (index + 1)} checked={item.selected}
        onChange={(event) => setItems((current) => current.map((row, i) => i === index ? { ...row, selected: event.target.checked } : row))}/>
      <input aria-label={"Edit item " + (index + 1)} value={item.label} maxLength={180}
        onChange={(event) => setItems((current) => current.map((row, i) => i === index ? { ...row, label: event.target.value } : row))}/>
    </div>)}
    {error && <p role="alert" className="field-error">{error}</p>}
    <div className="form-actions">
      <button disabled={pending} onClick={async () => {
        setPending(true); setError("");
        try {
          const next = await invoke<string[]>("groq_breakdown", { title, notes: include ? notes : null });
          setItems(next.map((label) => ({ label, selected: true })));
        } catch (failure) { setError(String(failure)); }
        finally { setPending(false); }
      }}>{pending ? "Requesting suggestions…" : items.length ? "Regenerate" : "Ask Groq"}</button>
      <button className="primary" disabled={pending || !items.some((item) => item.selected && item.label.trim())}
        onClick={async () => {
          setPending(true);
          try { await apply(items.filter((item) => item.selected && item.label.trim()).map((item) => item.label.trim())); }
          finally { setPending(false); }
        }}>Add to checklist</button>
    </div>
  </div>;
}
