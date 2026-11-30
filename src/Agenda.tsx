import type { CSSProperties, DragEvent } from "react";
import { Plus } from "lucide-react";
import { shiftDays, type Block } from "../packages/domain/planner.ts";

const hour = 3_600_000;
const rowHeight = 42;
const time = (stamp: number) => new Date(stamp).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export function Agenda({ day, blocks, nameOf, edit, add, drop }: {
  day: string; blocks: Block[]; nameOf: (block: Block) => string; edit: (block: Block) => void;
  add: (start: number) => void; drop: (event: DragEvent<HTMLElement>, start: number) => void;
}) {
  const midnight = +new Date(day + "T00:00:00");
  const nextDay = +new Date(shiftDays(day, 1) + "T00:00:00");
  const workingStart = +new Date(day + "T08:00:00");
  const workingEnd = +new Date(day + "T18:00:00");
  const events = blocks.map((block) => ({
    block, start: Math.max(midnight, Date.parse(block.start)), end: Math.min(nextDay, Date.parse(block.end)),
  })).sort((a, b) => a.start - b.start || a.end - b.end);
  const start = Math.min(workingStart, events[0]?.start ?? workingStart);
  const gridStart = Math.max(midnight, midnight + Math.floor((start - midnight) / hour) * hour);
  const last = events.reduce((latest, event) => Math.max(latest, event.end), workingEnd);
  const gridEnd = Math.min(nextDay, midnight + Math.ceil((last - midnight) / hour) * hour);
  const hours = Array.from({ length: Math.ceil((gridEnd - gridStart) / hour) }, (_, index) => gridStart + index * hour);

  let lanes: number[] = [];
  let group: { block: Block; start: number; end: number; lane: number; windows: number }[] = [];
  const placed: typeof group = [];
  function flush() {
    placed.push(...group.map((item) => ({ ...item, windows: lanes.length })));
    lanes = [];
    group = [];
  }
  events.forEach((event) => {
    if (lanes.length && lanes.every((end) => end <= event.start)) flush();
    const visualEnd = Math.max(event.end, event.start + 30 * 60_000);
    const free = lanes.findIndex((end) => end <= event.start);
    const lane = free === -1 ? lanes.length : free;
    lanes[lane] = visualEnd;
    group.push({ ...event, lane, windows: 1 });
  });
  flush();
  const dateLabel = new Date(day + "T12:00:00").toLocaleDateString(undefined, { dateStyle: "full" });

  return <div className="agenda-scroll" aria-label={"Schedule for " + dateLabel}>
    <div className="agenda-rows">
      {hours.map((stamp) => <div className="agenda-row" key={stamp}>
        <span className="hour-label">{time(stamp).replace(":00", "")}</span>
        <button type="button" className="agenda-slot" aria-label={"Add block at " + time(stamp)}
          onClick={() => add(stamp)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => drop(event, stamp)}>
          <Plus size={14}/>
        </button>
      </div>)}
      <div className="agenda-events">
        {placed.map(({ block, start, end, lane, windows }) => {
          const style = {
            "--event-top": ((start - gridStart) / hour * rowHeight) + "px",
            "--event-height": Math.max(20, (end - start) / hour * rowHeight - 2) + "px",
            "--event-left": (lane / windows * 100) + "%",
            "--event-width": (100 / windows) + "%",
          } as CSSProperties;
          const title = nameOf(block);
          return <button type="button" className="agenda-event" key={block.id + ":" + start} style={style}
            title={title + " · " + time(start) + "–" + time(end)} aria-label={title + ", " + time(start) + " to " + time(end)}
            onClick={() => edit(block)} draggable onDragStart={(event) => event.dataTransfer.setData("application/x-dayloom-block", block.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => drop(event, gridStart + Math.floor((start - gridStart) / hour) * hour)}>
            <strong>{title}</strong>{(end - start) >= hour * 0.7 && <small>{time(start)} – {time(end)}</small>}
          </button>;
        })}
      </div>
    </div>
  </div>;
}
