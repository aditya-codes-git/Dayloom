import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ArrowDownToLine, ArrowUpFromLine, CalendarDays, Check, ChevronLeft, ChevronRight, Circle, Film, Folder, Inbox, LayoutGrid, Plus, Search, Settings, Sparkles, Sun, X } from "lucide-react";
import { dateFromKey, dateKey, forToday, identifier, moveBlock, newTask, onDay, shiftDays, weekStart, youtubeLink, type Block, type Task, type Workspace } from "../packages/domain/planner.ts";
import * as storage from "./storage";
import "./styles.css";

type View = "Today" | "Inbox" | "Calendar" | "Habits" | "Learning" | "Settings" | "Project";
type CalendarMode = "Day" | "Week" | "Month";
type DraftBlock = { id?: string; taskId: string | null; title: string; day: string; endDay: string; start: string; end: string };

const formatDay = (key: string, options: Intl.DateTimeFormatOptions) => dateFromKey(key).toLocaleDateString(undefined, options);
const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const timeField = (iso: string) => new Date(iso).toTimeString().slice(0, 5);
const blockOrder = (a: Block, b: Block) => Date.parse(a.start) - Date.parse(b.start);
const nav = [["Today", Sun], ["Inbox", Inbox], ["Calendar", CalendarDays], ["Habits", LayoutGrid], ["Learning", Film]] as const;

function Modal({ title, children, dismiss }: { title: string; children: ReactNode; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    const node = dialog.current!;
    node.showModal();
    return () => { if (node.open) node.close(); if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); dismiss(); }}>
    <div className="dialog-title"><h2>{title}</h2><button className="icon" aria-label="Close dialog" onClick={dismiss}><X size={18}/></button></div>
    {children}
  </dialog>;
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [view, setView] = useState<View>("Today");
  const [project, setProject] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [day, setDay] = useState(dateKey);
  const [mode, setMode] = useState<CalendarMode>("Week");
  const [query, setQuery] = useState("");
  const [capture, setCapture] = useState(false);
  const [nameForm, setNameForm] = useState<"project" | "habit" | null>(null);
  const [blockForm, setBlockForm] = useState<DraftBlock | null>(null);
  const [proposal, setProposal] = useState<string[] | null>(null);
  const [theme, setTheme] = useState(localStorage.getItem("dayloom-theme") ?? "system");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [undo, setUndo] = useState<Workspace | null>(null);
  const current = useRef<Workspace | undefined>(undefined);
  const busy = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const report = (value: unknown) => setError(String(value instanceof Error ? value.message : value));

  function refresh() {
    setError("");
    void storage.load().then((data) => { current.current = data; setWorkspace(data); }).catch(report);
  }
  useEffect(refresh, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("dayloom-theme", theme);
  }, [theme]);
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (event.ctrlKey && event.key.toLowerCase() === "n") { event.preventDefault(); setCapture(true); }
      if (event.ctrlKey && event.key.toLowerCase() === "k") { event.preventDefault(); search.current?.focus(); }
      if (event.key === "Escape") { setSelected(null); setQuery(""); }
    };
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);

  async function commit(next: Workspace, message?: string, keepUndo = true) {
    if (busy.current) return false;
    busy.current = true; setPending(true); setError("");
    try {
      await storage.save(next);
      setUndo(keepUndo ? current.current ?? null : null);
      current.current = next; setWorkspace(next); setNotice(message ?? "");
      return true;
    } catch (value) { report(value); return false; }
    finally { busy.current = false; setPending(false); }
  }
  async function changeTask(task: Task, message?: string) {
    const data = current.current!;
    return commit({ ...data, tasks: data.tasks.map((item) => item.id === task.id ? task : item) }, message);
  }
  function navigate(next: View, id: string | null = null) {
    setView(next); setProject(id); setSelected(null); setQuery("");
  }
  async function restore() {
    if (busy.current || !window.confirm("Replace this workspace with the selected backup? A safety copy will be created first.")) return;
    busy.current = true; setPending(true); setError("");
    try {
      const data = await storage.restoreBackup();
      if (data) { current.current = data; setWorkspace(data); setUndo(null); setSelected(null); setNotice("Backup restored."); }
    } catch (value) { report(value); }
    finally { busy.current = false; setPending(false); }
  }

  if (!workspace) return <main className="loading"><h1>Dayloom</h1>{error ? <><p role="alert">{error}</p><button onClick={refresh}>Try again</button></> : <p>Opening your workspace…</p>}</main>;
  const data = workspace;
  const task = data.tasks.find((item) => item.id === selected);
  const today = dateKey();
  const active = data.tasks.filter((item) => !item.archived);
  const scheduled = new Set(data.blocks.filter((block) => onDay(block, day)).map((block) => block.taskId));
  const hasBlock = new Set(data.blocks.map((block) => block.taskId));
  const due = active.filter((item) => forToday(item, day) || scheduled.has(item.id));
  const loose = active.filter((item) => !item.planned && !item.completedAt && !hasBlock.has(item.id) && !forToday(item, day));
  const filtered = query.trim() ? active.filter((item) => {
    const label = data.projects.find((p) => p.id === item.projectId)?.name;
    return [item.title, item.notes, label, ...item.tags, ...item.resources.flatMap((resource) => [resource.url, resource.notes])]
      .some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
  }) : null;

  function beginBlock(item?: Task, existing?: Block, key = day) {
    if (existing) setBlockForm({ id: existing.id, taskId: existing.taskId, title: existing.title,
      day: dateKey(new Date(existing.start)), start: timeField(existing.start),
      endDay: dateKey(new Date(existing.end)), end: timeField(existing.end) });
    else setBlockForm({ taskId: item?.id ?? null, title: "", day: key, endDay: key, start: "09:00", end: "10:00" });
  }
  function blockName(block: Block) { return data.tasks.find((item) => item.id === block.taskId)?.title ?? block.title; }

  const renderTask = (item: Task) => <div key={item.id} className={"task-row" + (item.id === selected ? " selected" : "")} draggable
      onDragStart={(event) => event.dataTransfer.setData("application/x-dayloom-task", item.id)}>
    <button className="icon checkbox" aria-label={(item.completedAt ? "Reopen " : "Complete ") + item.title} aria-pressed={!!item.completedAt}
      disabled={pending} onClick={() => void changeTask({ ...item, completedAt: item.completedAt ? null : new Date().toISOString() }, item.completedAt ? "Task reopened." : "Task completed.")}>
      {item.completedAt ? <Check size={17}/> : <Circle size={17}/>}
    </button>
    <button className={"task-label" + (item.completedAt ? " done" : "")} onClick={() => setSelected(item.id)}>
      <span>{item.title}</span><small>{item.due ? "Due " + formatDay(item.due, { month: "short", day: "numeric" }) : item.tags.slice(0, 2).join(" · ")}</small>
    </button>
    {item.priority !== "none" && <span className={"priority " + item.priority} title={item.priority + " priority"}/>}
    <button className="icon row-action" aria-label={"Schedule " + item.title} onClick={() => beginBlock(item)}><CalendarDays size={16}/></button>
  </div>;
  const taskGroup = (label: string, items: Task[], empty: string) => <section className="task-group"><h2>{label}<span>{items.length}</span></h2>
    {items.length ? items.map(renderTask) : <p className="empty">{empty}</p>}</section>;

  function timeline(key: string, compact = false) {
    const blocks = data.blocks.filter((block) => onDay(block, key)).sort(blockOrder);
    return <div className={"timeline" + (compact ? " compact" : "")}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const blockId = event.dataTransfer.getData("application/x-dayloom-block");
        const taskId = event.dataTransfer.getData("application/x-dayloom-task");
        const moved = data.blocks.find((item) => item.id === blockId);
        const target = data.tasks.find((item) => item.id === taskId);
        if (moved) void commit({ ...data, blocks: data.blocks.map((item) => item.id === blockId ? moveBlock(item, key) : item) }, "Time block moved.");
        else if (target) beginBlock(target, undefined, key);
      }}>
      {blocks.map((block) => <button className="event" key={block.id} onClick={() => beginBlock(undefined, block)}
        draggable onDragStart={(event) => event.dataTransfer.setData("application/x-dayloom-block", block.id)}>
        <span>{clock(block.start)}{!compact && " – " + clock(block.end)}</span><strong>{blockName(block)}</strong>
      </button>)}
      {active.filter((item) => item.due === key).map((item) => <button className="deadline" key={item.id} onClick={() => setSelected(item.id)}>Due · {item.title}</button>)}
      {!blocks.length && !compact && <p className="empty">No work blocks yet. Drop a task here or add a block.</p>}
      <button className={compact ? "icon day-add" : "quiet"} aria-label={"Add block for " + key} onClick={() => beginBlock(undefined, undefined, key)}>
        <Plus size={15}/>{!compact && " Add block"}
      </button>
    </div>;
  }

  function calendar() {
    const first = mode === "Month" ? weekStart(day.slice(0, 7) + "-01") : weekStart(day);
    const keys = Array.from({ length: mode === "Month" ? 42 : 7 }, (_, i) => shiftDays(first, i));
    const advance = (delta: number) => {
      if (mode !== "Month") return setDay(shiftDays(day, delta * (mode === "Week" ? 7 : 1)));
      const target = dateFromKey(day.slice(0, 7) + "-01"); target.setMonth(target.getMonth() + delta); setDay(dateKey(target));
    };
    return <section className="calendar-view"><div className="calendar-toolbar">
      <div className="cluster"><button className="icon" aria-label="Previous period" onClick={() => advance(-1)}><ChevronLeft size={18}/></button>
        <button className="icon" aria-label="Next period" onClick={() => advance(1)}><ChevronRight size={18}/></button>
        <button className="quiet" onClick={() => setDay(today)}>Today</button>
        <strong>{formatDay(day, { month: "long", year: "numeric", ...(mode === "Day" ? { day: "numeric" } : {}) })}</strong></div>
      <div className="segmented">{(["Day", "Week", "Month"] as const).map((item) => <button key={item} aria-pressed={mode === item} onClick={() => setMode(item)}>{item}</button>)}</div>
    </div>
    {mode === "Day" ? timeline(day) : <div className="calendar-scroll"><div className={"calendar-grid " + mode.toLowerCase()}>
      {keys.map((key) => <section className={(key === today ? "current " : "") + (mode === "Month" && !key.startsWith(day.slice(0, 7)) ? "outside" : "")} key={key}>
        <button className="date-label" onClick={() => { setMode("Day"); setDay(key); }} aria-label={formatDay(key, { dateStyle: "full" })}>
          {formatDay(key, mode === "Week" ? { weekday: "short", day: "numeric" } : { day: "numeric" })}
        </button>{timeline(key, true)}</section>)}
    </div></div>}</section>;
  }

  function habits() {
    return <section className="task-group"><h2>{day === today ? "Today’s habits" : formatDay(day, { month: "short", day: "numeric" }) + " habits"}</h2>
      {data.habits.length === 0 && <p className="empty">Choose a habit to track each day.</p>}
      {data.habits.map((habit) => <label className="habit" key={habit.id}><input type="checkbox" disabled={pending} checked={habit.days.includes(day)}
        onChange={(event) => void commit({ ...data, habits: data.habits.map((item) => item.id !== habit.id ? item : {
          ...item, days: event.target.checked ? [...item.days, day] : item.days.filter((key) => key !== day),
        }) })}/><span>{habit.name}</span></label>)}
      <button className="quiet" onClick={() => setNameForm("habit")}><Plus size={15}/> Add habit</button>
    </section>;
  }

  const heading = filtered ? "Search results" : view === "Project" ? data.projects.find((item) => item.id === project)?.name ?? "Project" : view;
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark"><Sun size={18}/></span><strong>Dayloom</strong></div>
      <button className="primary quick" onClick={() => setCapture(true)}><Plus size={17}/> New task <kbd>Ctrl N</kbd></button>
      <nav aria-label="Workspace">{nav.map(([label, Icon]) => <button key={label} className={view === label ? "active" : ""} aria-current={view === label ? "page" : undefined} onClick={() => navigate(label)}><Icon size={17}/>{label}</button>)}</nav>
      <div className="project-heading"><span>Projects</span><button className="icon" aria-label="New project" onClick={() => setNameForm("project")}><Plus size={16}/></button></div>
      <nav aria-label="Projects">{data.projects.map((item) => <button key={item.id} className={project === item.id ? "active" : ""} onClick={() => navigate("Project", item.id)}><Folder size={16}/><span>{item.name}</span></button>)}</nav>
      <div className="sidebar-bottom"><button className="quiet" onClick={() => navigate("Settings")}><Settings size={17}/> Settings</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="search"><Search size={17}/><input ref={search} aria-label="Search tasks and links" placeholder="Search tasks and links" value={query} onChange={(event) => setQuery(event.target.value)}/>{query ? <button className="icon" aria-label="Clear search" onClick={() => setQuery("")}><X size={14}/></button> : <kbd>Ctrl K</kbd>}</div></header>
      <div className={"content " + (view === "Calendar" ? "wide" : "")}>
        <div className="page-title"><div><h1>{heading}</h1>{view === "Today" && !filtered && <p>{formatDay(day, { dateStyle: "full" })}</p>}</div>
          {view === "Today" && !filtered && <div className="cluster"><button className="icon" aria-label="Previous day" onClick={() => setDay(shiftDays(day, -1))}><ChevronLeft size={18}/></button><button className="quiet" onClick={() => setDay(today)}>Today</button><button className="icon" aria-label="Next day" onClick={() => setDay(shiftDays(day, 1))}><ChevronRight size={18}/></button></div>}</div>
        {filtered ? taskGroup("Matches", filtered, "No matching tasks.") :
          view === "Today" ? <div className="today-grid"><div>
            <div className="summary"><span><strong>{due.filter((item) => item.completedAt).length}</strong> completed</span><span><strong>{data.habits.filter((item) => item.days.includes(day)).length}/{data.habits.length}</strong> habits</span></div>
            {taskGroup("Planned and due", due, "Nothing is planned for this day.")}
            {taskGroup("Unscheduled", loose, "No unscheduled tasks.")}
          </div><div><section className="task-group"><h2>Schedule</h2>{timeline(day)}</section>{habits()}</div></div> :
          view === "Calendar" ? calendar() :
          view === "Inbox" ? <>{taskGroup("Tasks", active.filter((item) => !item.projectId), "Your inbox is clear.")}{taskGroup("Archived", data.tasks.filter((item) => item.archived && !item.projectId), "No archived tasks.")}</> :
          view === "Project" ? <>{taskGroup("Tasks", active.filter((item) => item.projectId === project), "No tasks in this project.")}{taskGroup("Archived", data.tasks.filter((item) => item.archived && item.projectId === project), "No archived tasks.")}</> :
          view === "Habits" ? <><label className="filter-date">Day <input type="date" value={day} onChange={(event) => event.target.value && setDay(event.target.value)}/></label>{habits()}</> :
          view === "Learning" ? <section className="task-group"><h2>Saved on tasks</h2>
            {!active.some((item) => item.resources.length) && <p className="empty">Open a task and add a YouTube video or playlist.</p>}
            {active.flatMap((item) => item.resources.map((resource) => <article className="resource" key={resource.id}><Film size={18}/><div><button className="text-button" onClick={() => setSelected(item.id)}>{item.title}</button><p>{resource.notes || resource.url}</p><button className="quiet" onClick={() => void storage.openVideo(resource.url).catch(report)}>Open in YouTube</button></div></article>))}
          </section> :
          <section className="task-group settings"><h2>Appearance</h2><label>Theme<select value={theme} onChange={(event) => setTheme(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <h2>Workspace data</h2><button className="quiet" disabled={pending} onClick={() => void storage.exportBackup().then((saved) => { if (saved) setNotice("Backup exported."); }).catch(report)}><ArrowDownToLine size={17}/> Export backup</button>
            <button className="quiet" disabled={!storage.desktop || pending} onClick={() => void restore()}><ArrowUpFromLine size={17}/> Restore backup</button>
            {!storage.desktop && <p className="empty">Browser preview. Restore is available in the Windows app.</p>}
          </section>}
      </div>
      {(error || notice) && <div className={"toast" + (error ? " error" : "")} role={error ? "alert" : "status"}><span>{error || notice}</span>
        {!error && undo && <button className="quiet" disabled={pending} onClick={() => void commit(undo, "Change undone.", false)}>Undo</button>}
        <button className="icon" aria-label="Dismiss message" onClick={() => { setError(""); setNotice(""); }}><X size={16}/></button></div>}
    </main>
    {task && <TaskInspector key={JSON.stringify(task)} task={task} data={data} pending={pending} dismiss={() => setSelected(null)}
      save={changeTask} report={report} schedule={() => beginBlock(task)} preview={() => setProposal(["Review " + task.title, "List the first concrete action", "Set aside time to complete it"])}
      remove={async () => {
        if (await commit({ ...data, tasks: data.tasks.filter((item) => item.id !== task.id),
          blocks: data.blocks.filter((block) => block.taskId !== task.id) }, "Task deleted.")) setSelected(null);
      }}/>}
    {capture && <Modal title="New task" dismiss={() => setCapture(false)}><form onSubmit={async (event) => {
      event.preventDefault(); const form = new FormData(event.currentTarget); const title = String(form.get("title") ?? "").trim();
      if (!title) return;
      const item = newTask(title, project, view === "Today" && form.has("plan") ? day : "");
      if (await commit({ ...data, tasks: [...data.tasks, item] }, "Task added.")) { setCapture(false); setSelected(item.id); }
    }}><label>Task name<input name="title" placeholder="What do you need to do?" autoFocus required maxLength={240}/></label>
      {view === "Today" && <label className="check-label"><input type="checkbox" name="plan" defaultChecked/> Plan for {formatDay(day, { month: "short", day: "numeric" })}</label>}
      <div className="form-actions"><button type="button" onClick={() => setCapture(false)}>Cancel</button><button className="primary" disabled={pending}>Add task</button></div>
    </form></Modal>}
    {nameForm && <Modal title={"New " + nameForm} dismiss={() => setNameForm(null)}><form onSubmit={async (event) => {
      event.preventDefault(); const name = String(new FormData(event.currentTarget).get("name") ?? "").trim(); if (!name) return;
      const id = identifier();
      const next = nameForm === "project" ? { ...data, projects: [...data.projects, { id, name }] } : { ...data, habits: [...data.habits, { id, name, days: [] }] };
      if (await commit(next, nameForm === "project" ? "Project created." : "Habit added.")) {
        if (nameForm === "project") navigate("Project", id);
        setNameForm(null);
      }
    }}><label>Name<input name="name" required autoFocus maxLength={120}/></label><div className="form-actions"><button className="primary" disabled={pending}>Create</button></div></form></Modal>}
    {blockForm && <Modal title={blockForm.id ? "Edit time block" : "Schedule time"} dismiss={() => setBlockForm(null)}>
      <form onSubmit={async (event) => {
        event.preventDefault(); const values = new FormData(event.currentTarget);
        const start = new Date(values.get("day") + "T" + values.get("start"));
        const end = new Date(values.get("endDay") + "T" + values.get("end"));
        if (!(start < end)) { report("The end must be after the start."); return; }
        const title = String(values.get("title") ?? "").trim();
        if (!blockForm.taskId && !title) return;
        const item = { id: blockForm.id ?? identifier(), taskId: blockForm.taskId, title, start: start.toISOString(), end: end.toISOString(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
        const blocks = blockForm.id ? data.blocks.map((block) => block.id === item.id ? item : block) : [...data.blocks, item];
        if (await commit({ ...data, blocks }, "Schedule updated.")) setBlockForm(null);
      }}>
        {blockForm.taskId ? <p>{data.tasks.find((item) => item.id === blockForm.taskId)?.title}</p> : <label>Event name<input name="title" defaultValue={blockForm.title} required maxLength={240}/></label>}
        <div className="field-pair"><label>Start day<input type="date" name="day" value={blockForm.day} required onChange={(event) => {
          const key = event.target.value;
          setBlockForm({ ...blockForm, day: key, endDay: blockForm.endDay === blockForm.day || blockForm.endDay < key ? key : blockForm.endDay });
        }}/></label><label>End day<input type="date" name="endDay" value={blockForm.endDay} required onChange={(event) => setBlockForm({ ...blockForm, endDay: event.target.value })}/></label></div>
        <div className="field-pair"><label>Start<input type="time" name="start" defaultValue={blockForm.start} required/></label><label>End<input type="time" name="end" defaultValue={blockForm.end} required/></label></div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions">{blockForm.id && <button type="button" className="danger" disabled={pending} onClick={async () => { if (await commit({ ...data, blocks: data.blocks.filter((block) => block.id !== blockForm.id) }, "Time block removed.")) setBlockForm(null); }}>Remove</button>}
          <button className="primary" disabled={pending}>Save block</button></div>
      </form></Modal>}
    {proposal && task && <Modal title="Task breakdown preview" dismiss={() => setProposal(null)}>
      <p>Example suggestions. This preview runs locally without AI.</p>
      <ul>{proposal.map((item) => <li key={item}>{item}</li>)}</ul>
      <div className="form-actions"><button type="button" onClick={() => setProposal(null)}>Cancel</button><button className="primary" disabled={pending} onClick={async () => {
        if (await changeTask({ ...task, checklist: [...task.checklist, ...proposal.map((title) => ({ id: identifier(), title, done: false }))] }, "Checklist added.")) setProposal(null);
      }}>Add to checklist</button></div>
    </Modal>}
  </div>;
}

function TaskInspector({ task, data, pending, dismiss, save, report, schedule, preview, remove }: {
  task: Task; data: Workspace; pending: boolean; dismiss: () => void;
  save: (task: Task, message?: string) => Promise<boolean>; report: (value: unknown) => void;
  schedule: () => void; preview: () => void; remove: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(task);
  const [tagText, setTagText] = useState(task.tags.join(", "));
  const [check, setCheck] = useState("");
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const update = (fields: Partial<Task>) => setDraft((item) => ({ ...item, ...fields }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(task) || tagText !== task.tags.join(", ");
  function submit(event: FormEvent) {
    event.preventDefault();
    const title = draft.title.trim(); if (!title) return;
    const tags = [...new Set(tagText.split(",").map((tag) => tag.trim()).filter(Boolean))];
    void save({ ...draft, title, tags }, "Task saved.");
  }
  return <aside className="inspector" aria-label="Task details"><div className="dialog-title"><h2>Task details</h2><button className="icon" aria-label="Close task details" onClick={() => { if (!dirty || window.confirm("Discard unsaved task changes?")) dismiss(); }}><X size={18}/></button></div>
    <form onSubmit={submit}>
      <label>Title<input value={draft.title} onChange={(event) => update({ title: event.target.value })} maxLength={240} required/></label>
      <label>Notes<textarea rows={3} value={draft.notes} onChange={(event) => update({ notes: event.target.value })}/></label>
      <div className="field-pair"><label>Planned day<input type="date" value={draft.planned} onChange={(event) => update({ planned: event.target.value })}/></label>
      <label>Deadline<input type="date" value={draft.due} onChange={(event) => update({ due: event.target.value })}/></label></div>
      <div className="field-pair"><label>Project<select value={draft.projectId ?? ""} onChange={(event) => update({ projectId: event.target.value || null })}><option value="">Inbox</option>{data.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Priority<select value={draft.priority} onChange={(event) => update({ priority: event.target.value as Task["priority"] })}><option value="none">None</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label></div>
      <label>Tags<input value={tagText} onChange={(event) => setTagText(event.target.value)} placeholder="Separate with commas"/></label>
      <section><h3>Checklist</h3>{draft.checklist.map((item) => <div className="inline" key={item.id}><label className="check-label"><input type="checkbox" checked={item.done}
        onChange={(event) => update({ checklist: draft.checklist.map((row) => row.id === item.id ? { ...row, done: event.target.checked } : row) })}/>{item.title}</label>
        <button type="button" className="icon" aria-label={"Remove " + item.title} onClick={() => update({ checklist: draft.checklist.filter((row) => row.id !== item.id) })}><X size={14}/></button></div>)}
        <div className="inline"><input aria-label="New checklist item" placeholder="Add an item" value={check} onChange={(event) => setCheck(event.target.value)}/><button type="button" className="icon" aria-label="Add checklist item" disabled={!check.trim()} onClick={() => {
          update({ checklist: [...draft.checklist, { id: identifier(), title: check.trim(), done: false }] }); setCheck("");
        }}><Plus size={16}/></button></div>
        <button type="button" className="quiet" disabled={dirty} onClick={preview}><Sparkles size={15}/> Preview task breakdown</button>
      </section>
      <section><h3>YouTube links</h3>{draft.resources.map((item) => <div className="resource-item" key={item.id}><div className="inline">
        <button type="button" className="text-button" onClick={() => void storage.openVideo(item.url).catch(report)}>{item.url.includes("/playlist") ? "Open playlist" : "Open video"}</button>
        <button type="button" className="icon" aria-label="Remove YouTube link" onClick={() => update({ resources: draft.resources.filter((row) => row.id !== item.id) })}><X size={14}/></button></div>
        <input value={item.notes} aria-label="YouTube notes" placeholder="Why did you save it?" onChange={(event) => update({ resources: draft.resources.map((row) => row.id === item.id ? { ...row, notes: event.target.value } : row) })}/></div>)}
        <div className="inline"><input aria-label="YouTube URL" placeholder="Paste a YouTube link" value={link} onChange={(event) => { setLink(event.target.value); setLinkError(""); }}/><button type="button" className="icon" aria-label="Attach YouTube link" disabled={!link.trim()} onClick={() => {
          const url = youtubeLink(link); if (!url) { setLinkError("Enter a YouTube video or playlist URL."); return; }
          if (draft.resources.some((item) => item.url === url)) { setLinkError("That link is already attached."); return; }
          update({ resources: [...draft.resources, { id: identifier(), url, notes: "" }] }); setLink("");
        }}><Plus size={16}/></button></div>{linkError && <p className="field-error" role="alert">{linkError}</p>}
      </section>
      <div className="form-actions"><button type="button" disabled={pending || dirty} onClick={schedule}>Schedule</button><button className="primary" disabled={pending || !dirty}>Save task</button></div>
      <div className="inspector-footer"><button type="button" className="quiet" disabled={pending || dirty} onClick={() => void save({ ...task, archived: !task.archived }, task.archived ? "Task restored." : "Task archived.")}>{task.archived ? "Unarchive" : "Archive"}</button>
      <button type="button" className="danger" disabled={pending} onClick={() => { if (window.confirm("Delete this task and its work blocks?")) void remove(); }}>Delete task</button></div>
    </form>
  </aside>;
}

createRoot(document.getElementById("root")!).render(<App/>);
