import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "./storage";
import type { Workspace } from "../packages/domain/planner.ts";

type ReminderState = { next: number; seen: number };
const STORAGE = "dayloom-reminders-v1";
const TWELVE_HOURS = 12 * 60 * 60_000;
const TEN_MINUTES = 10 * 60_000;

function readState(): Record<string, ReminderState> {
  try { return JSON.parse(localStorage.getItem(STORAGE) ?? "{}"); }
  catch { return {}; }
}
function writeState(state: Record<string, ReminderState>) {
  localStorage.setItem(STORAGE, JSON.stringify(state));
}

export function Reminders({ workspace }: { workspace: Workspace }) {
  const [items, setItems] = useState<{ key: string; title: string }[]>([]);
  useEffect(() => {
    function check() {
      const now = Date.now();
      const state = readState();
      const upcoming: { key: string; title: string }[] = [];
      const activeKeys = new Set<string>();
      for (const block of workspace.blocks) {
        if (block.reminderMinutes == null) continue;
        const task = workspace.tasks.find((entry) => entry.id === block.taskId);
        if (task?.completedAt || task?.archived) continue;
        const time = Date.parse(block.start);
        if (now - time > TWELVE_HOURS) continue;
        const key = block.id + "|" + block.start + "|" + block.reminderMinutes;
        activeKeys.add(key);
        const entry = state[key];
        const next = entry?.next ?? time - block.reminderMinutes * 60_000;
        if (next > now || entry?.seen === next) continue;
        const title = task?.title ?? block.title;
        state[key] = { next, seen: next };
        upcoming.push({ key, title });
        if (desktop) void invoke("show_reminder", { title, missed: now > time }).catch(() => undefined);
      }
      const obsolete = Object.keys(state).filter((key) => !activeKeys.has(key));
      for (const key of obsolete) delete state[key];
      if (upcoming.length || obsolete.length) writeState(state);
      setItems((current) => {
        if (!upcoming.length && current.every((item) => activeKeys.has(item.key))) return current;
        return [...current.filter((item) => activeKeys.has(item.key)), ...upcoming];
      });
    }
    check();
    const timer = window.setInterval(check, 30_000);
    window.addEventListener("focus", check);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", check); };
  }, [workspace]);
  const item = items[0];
  if (!item) return null;
  const dismiss = () => setItems((current) => current.filter((other) => other.key !== item.key));
  return <aside className="reminder-notice" role="status"><Bell size={16}/><span>{item.title}{items.length > 1 ? " · " + (items.length - 1) + " more" : ""}</span>
    <button type="button" onClick={() => {
      const state = readState();
      state[item.key] = { next: Date.now() + TEN_MINUTES, seen: 0 };
      writeState(state);
      dismiss();
    }}>Snooze 10 min</button>
    <button type="button" className="icon" aria-label="Dismiss reminder" onClick={dismiss}><X size={15}/></button>
  </aside>;
}
