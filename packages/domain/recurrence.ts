import { dateKey, identifier, shiftDays, type Task, type Workspace } from "./planner.ts";

export type RepeatRule = "daily" | "weekdays" | "weekly" | "after-3-days";

export function nextOccurrence(rule: RepeatRule, anchor: string, completedDay: string) {
  if (rule === "after-3-days") return shiftDays(completedDay, 3);
  const interval = rule === "weekly" ? 7 : 1;
  const lateDays = Math.max(0, (Date.parse(completedDay) - Date.parse(anchor)) / 86_400_000);
  let next = shiftDays(anchor, (Math.floor(lateDays / interval) + 1) * interval);
  if (rule === "weekdays") while ([0, 6].includes(new Date(next + "T12:00:00").getDay())) next = shiftDays(next, 1);
  return next;
}

export function toggleTaskCompletion(workspace: Workspace, selected: Task, now = new Date()): Workspace {
  const completedAt = selected.completedAt ? null : now.toISOString();
  const tasks = workspace.tasks.map((task) => task.id === selected.id ? { ...task, completedAt } : task);
  if (!completedAt || !selected.repeat || tasks.some((task) => task.previousOccurrenceId === selected.id))
    return { ...workspace, tasks };
  const today = dateKey(now);
  const anchor = selected.planned || selected.due || today;
  const planned = nextOccurrence(selected.repeat, anchor, today);
  let due = "";
  if (selected.due) {
    const distance = Math.round((Date.parse(selected.due) - Date.parse(anchor)) / 86_400_000);
    due = shiftDays(planned, distance);
  }
  tasks.push({
    ...selected, id: identifier(), previousOccurrenceId: selected.id, planned, due, completedAt: null, archived: false,
    checklist: selected.checklist.map((row) => ({ ...row, id: identifier(), done: false })),
    resources: selected.resources.map((row) => ({ ...row, id: identifier() })),
  });
  return { ...workspace, tasks };
}
