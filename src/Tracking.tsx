import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Square, Timer } from "lucide-react";
import { dateFromKey, dateKey, identifier, shiftDays, type Workspace } from "../packages/domain/planner.ts";
import { focusSeconds, habitComplete, logHabitAmount, MAX_FOCUS_SECONDS, MAX_HABIT_AMOUNT, pauseFocus, resumeFocus, weeklyReview, type Habit } from "../packages/domain/tracking.ts";

type Commit = (data: Workspace, message?: string) => Promise<boolean>;

export function HabitLog({ habit, day, pending, save }: { habit: Habit; day: string; pending: boolean; save: (habit: Habit) => void }) {
  if (habit.target === undefined) return <label className="habit"><input type="checkbox" disabled={pending} checked={habitComplete(habit, day)}
    onChange={(event) => save({ ...habit, days: event.target.checked ? [...habit.days, day] : habit.days.filter((key) => key !== day) })}/><span>{habit.name}</span></label>;
  const current = habit.amounts?.[day];
  return <form className="habit numeric-habit" key={String(current)} onSubmit={(event) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("amount") ?? "");
    save(logHabitAmount(habit, day, value === "" ? null : Number(value)));
  }}>
    <div><strong>{habit.name}</strong><small>{current === undefined ? "Unlogged" : current} / {habit.target} {habit.unit}</small></div>
    <input aria-label={habit.name + " amount"} name="amount" type="number" min={0} max={MAX_HABIT_AMOUNT} step="any" defaultValue={current ?? ""}/>
    <button type="submit" disabled={pending}>Log</button>
    {current !== undefined && <button type="button" className="quiet" disabled={pending} onClick={() => save(logHabitAmount(habit, day, null))}>Clear</button>}
  </form>;
}

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

export function FocusBar({ workspace, pending, commit, report }: { workspace: Workspace; pending: boolean; commit: Commit; report: (message: string) => void }) {
  const timer = workspace.focusTimer!;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (timer.runningSince === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer.runningSince]);
  const running = timer.runningSince !== null;
  const elapsed = focusSeconds(timer, now);
  return <section className="focus-bar" aria-label="Focus session">
    <Timer size={17}/><strong>{timer.title}</strong><time aria-label="Elapsed focus time">{duration(elapsed)}</time>
    <button className="quiet" disabled={pending} onClick={() => void commit({
      ...workspace, focusTimer: running ? pauseFocus(timer, Date.now()) : resumeFocus(timer, Date.now()),
    })}>{running ? <Pause size={15}/> : <Play size={15}/>} {running ? "Pause" : "Resume"}</button>
    <button disabled={pending} onClick={() => {
      const seconds = focusSeconds(timer, Date.now());
      if (seconds < 1) { report("Wait at least one second before saving a focus session."); return; }
      const session = { id: identifier(), taskId: timer.taskId, title: timer.title, day: timer.day, seconds };
      void commit({ ...workspace, focusTimer: null, focusSessions: [...(workspace.focusSessions ?? []), session] }, "Focus session saved.");
    }}><Square size={14}/> Finish</button>
    <button className="quiet" disabled={pending} onClick={() => {
      if (window.confirm("Discard this unfinished focus session?")) void commit({ ...workspace, focusTimer: null }, "Focus session discarded.");
    }}>Discard</button>
  </section>;
}

const timeLabel = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h " + minutes % 60 + " min";
};

export function Review({ workspace, day, changeDay, pending, commit }: {
  workspace: Workspace; day: string; changeDay: (key: string) => void; pending: boolean; commit: Commit;
}) {
  const entries = weeklyReview(workspace, day);
  const sessions = (workspace.focusSessions ?? []).filter((session) => session.day === day);
  const note = workspace.reflections?.[day] ?? "";
  const label = (key: string) => dateFromKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return <section className="review">
    <div className="calendar-toolbar">
      <div className="cluster"><button className="icon" aria-label="Previous week" onClick={() => changeDay(shiftDays(day, -7))}><ChevronLeft size={18}/></button>
        <strong>{label(entries[0].key)} – {label(entries[6].key)}</strong>
        <button className="icon" aria-label="Next week" onClick={() => changeDay(shiftDays(day, 7))}><ChevronRight size={18}/></button></div>
      <button className="quiet" onClick={() => changeDay(dateKey())}>This week</button>
    </div>
    <div className="calendar-scroll"><table className="review-table"><thead><tr><th scope="col">Day</th><th scope="col">Planned</th><th scope="col">Focus</th><th scope="col">Done</th><th scope="col">Habits</th></tr></thead><tbody>
      {entries.map((row) => <tr key={row.key} data-selected={row.key === day}><th scope="row"><button className="quiet" aria-pressed={row.key === day} onClick={() => changeDay(row.key)}>
        {dateFromKey(row.key).toLocaleDateString(undefined, { weekday: "short" })} {label(row.key)}</button></th>
        <td>{timeLabel(row.plannedSeconds)}</td><td>{timeLabel(row.recordedSeconds)}</td><td>{row.completed}</td><td>{row.habits}</td></tr>)}
    </tbody></table></div>
    <section className="task-group review-detail"><h2>Focus sessions · {label(day)}</h2>
      {!sessions.length && <p className="empty">No focus sessions recorded for this day.</p>}
      {sessions.map((session) => <form className="focus-entry" key={session.id + ":" + session.seconds} onSubmit={(event) => {
        event.preventDefault();
        const duration = Number(new FormData(event.currentTarget).get("seconds"));
        if (Number.isSafeInteger(duration) && duration >= 1 && duration <= MAX_FOCUS_SECONDS) void commit({
          ...workspace, focusSessions: (workspace.focusSessions ?? []).map((item) => item.id === session.id ? { ...item, seconds: duration } : item),
        }, "Focus duration updated.");
      }}><strong>{session.title}</strong><label>Seconds<input name="seconds" type="number" min={1} max={MAX_FOCUS_SECONDS} defaultValue={session.seconds} required/></label>
        <button disabled={pending}>Save</button><button type="button" className="danger" disabled={pending} onClick={() => {
          if (window.confirm("Remove this focus session?")) void commit({ ...workspace, focusSessions: (workspace.focusSessions ?? []).filter((item) => item.id !== session.id) }, "Focus session removed.");
        }}>Remove</button></form>)}
    </section>
    <form className="reflection" key={day + ":" + note} onSubmit={(event) => {
      event.preventDefault();
      const next = String(new FormData(event.currentTarget).get("reflection") ?? "").trim();
      const reflections = { ...workspace.reflections };
      if (next) reflections[day] = next;
      else delete reflections[day];
      void commit({ ...workspace, reflections }, "Reflection saved.");
    }}><label>Reflection · {label(day)}<textarea name="reflection" rows={4} defaultValue={note} maxLength={4000} placeholder="What went well? What would you change?"/></label><button disabled={pending}>Save reflection</button></form>
  </section>;
}
