import { dateFromKey, dateKey, shiftDays, weekStart, type Workspace } from "./planner.ts";

export interface Habit {
  id: string;
  name: string;
  days: string[];
  target?: number;
  unit?: string;
  amounts?: Record<string, number>;
}
export interface FocusTimer {
  taskId: string;
  title: string;
  day: string;
  elapsedSeconds: number;
  runningSince: number | null;
}
export interface FocusSession {
  id: string;
  taskId: string;
  title: string;
  day: string;
  seconds: number;
}

export const MAX_FOCUS_SECONDS = 24 * 60 * 60;
export const MAX_HABIT_AMOUNT = 1_000_000;
export function focusSeconds(timer: FocusTimer, now: number) {
  const running = timer.runningSince === null ? 0 : Math.max(0, Math.floor((now - timer.runningSince) / 1000));
  return Math.min(MAX_FOCUS_SECONDS, timer.elapsedSeconds + running);
}
export function pauseFocus(timer: FocusTimer, now: number): FocusTimer {
  return { ...timer, elapsedSeconds: focusSeconds(timer, now), runningSince: null };
}
export function resumeFocus(timer: FocusTimer, now: number): FocusTimer {
  return timer.runningSince === null ? { ...timer, runningSince: now } : timer;
}
export function habitComplete(habit: Habit, day: string): boolean {
  if (habit.target === undefined) return habit.days.includes(day);
  return (habit.amounts?.[day] ?? 0) >= habit.target;
}
export function logHabitAmount(habit: Habit, day: string, amount: number | null): Habit {
  if (habit.target === undefined || (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > MAX_HABIT_AMOUNT))) {
    throw new Error("Enter a value from 0 to " + MAX_HABIT_AMOUNT.toLocaleString() + ", or clear the entry.");
  }
  const amounts = { ...habit.amounts };
  if (amount === null) delete amounts[day];
  else amounts[day] = amount;
  return { ...habit, amounts };
}
export function weeklyReview(workspace: Workspace, day: string) {
  const first = weekStart(day);
  const keys = Array.from({ length: 7 }, (_, index) => shiftDays(first, index));
  return keys.map((key) => {
    const start = dateFromKey(key);
    start.setHours(0, 0, 0, 0);
    const end = dateFromKey(shiftDays(key, 1));
    end.setHours(0, 0, 0, 0);
    const plannedSeconds = workspace.blocks.reduce((sum, block) => block.taskId === null ? sum : sum + Math.max(0,
      Math.min(Date.parse(block.end), +end) - Math.max(Date.parse(block.start), +start)) / 1000, 0);
    return {
      key, plannedSeconds,
      recordedSeconds: (workspace.focusSessions ?? []).filter((session) => session.day === key)
        .reduce((sum, session) => sum + session.seconds, 0),
      completed: workspace.tasks.filter((task) => task.completedAt && dateKey(new Date(task.completedAt)) === key).length,
      habits: workspace.habits.filter((habit) => habitComplete(habit, key)).length,
    };
  });
}
