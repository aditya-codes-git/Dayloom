import type { FocusSession, FocusTimer, Habit } from "./tracking.ts";
import type { RepeatRule } from "./recurrence.ts";

export type Priority = "none" | "low" | "medium" | "high";
export interface Resource {
  id: string; url: string; notes: string; watched?: boolean;
  timestamps?: { id: string; seconds: number; label: string }[];
}
export interface Task {
  id: string; title: string; notes: string; projectId: string | null; tags: string[];
  priority: Priority; due: string; planned: string; completedAt: string | null; archived: boolean;
  checklist: { id: string; title: string; done: boolean }[];
  resources: Resource[];
  repeat?: RepeatRule | null;
  previousOccurrenceId?: string | null;
}
export interface Block {
  id: string; taskId: string | null; title: string; start: string; end: string; zone: string;
  reminderMinutes?: number | null;
  sourceKey?: string | null;
}
export interface Workspace {
  tasks: Task[];
  projects: { id: string; name: string }[];
  blocks: Block[];
  habits: Habit[];
  focusTimer?: FocusTimer | null;
  focusSessions?: FocusSession[];
  reflections?: Record<string, string>;
}
export const newWorkspace = (): Workspace => ({ tasks: [], projects: [], blocks: [], habits: [] });
export const identifier = () => crypto.randomUUID();
export const newTask = (title: string, projectId: string | null, planned = ""): Task => ({
  id: identifier(), title: title.trim(), projectId, planned, due: "", tags: [], notes: "",
  priority: "none", completedAt: null, archived: false, checklist: [], resources: [],
});
export function dateKey(date = new Date()) {
  const part = (n: number) => String(n).padStart(2, "0");
  return [date.getFullYear(), part(date.getMonth() + 1), part(date.getDate())].join("-");
}
export const dateFromKey = (key: string) => new Date(key + "T12:00:00");
export function shiftDays(key: string, delta: number) {
  const date = dateFromKey(key);
  date.setDate(date.getDate() + delta);
  return dateKey(date);
}
export function weekStart(key: string) {
  return shiftDays(key, -((dateFromKey(key).getDay() + 6) % 7));
}
export function youtubeLink(input: string) {
  try {
    const url = new URL(input.trim());
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    if (host === "youtu.be" || ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      const video = host === "youtu.be" ? url.pathname.slice(1) : url.pathname === "/watch"
        ? url.searchParams.get("v") : url.pathname.match(/^\/(?:shorts|live)\/([^/]+)$/)?.[1];
      const playlist = url.searchParams.get("list");
      if (video && /^[\w-]{11}$/.test(video)) return "https://www.youtube.com/watch?v=" + video;
      if (url.pathname === "/playlist" && playlist && /^[\w-]{2,128}$/.test(playlist))
        return "https://www.youtube.com/playlist?list=" + playlist;
    }
  } catch { return null; }
  return null;
}
export function onDay(block: Block, key: string) {
  const start = new Date(key + "T00:00:00").getTime();
  const end = new Date(shiftDays(key, 1) + "T00:00:00").getTime();
  return Date.parse(block.start) < end && Date.parse(block.end) > start;
}
export function moveBlock(block: Block, key: string, hour?: number): Block {
  const oldStart = new Date(block.start);
  const start = new Date(key + "T00:00:00");
  start.setHours(hour ?? oldStart.getHours(), hour === undefined ? oldStart.getMinutes() : 0);
  return { ...block, start: start.toISOString(), end: new Date(start.getTime() +
    Date.parse(block.end) - oldStart.getTime()).toISOString(),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}
export function forToday(task: Task, key: string) {
  return !task.archived && (task.planned === key || (!!task.due &&
    (task.due === key || (task.due < key && !task.completedAt && key === dateKey()))) ||
    (!!task.completedAt && dateKey(new Date(task.completedAt)) === key));
}
