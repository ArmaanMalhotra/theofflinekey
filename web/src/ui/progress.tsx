import { useEffect, useRef, useState } from "preact/hooks";
import { duration, plural } from "../core/format";
import * as p from "../core/progress";
import { MINUTE } from "../core/session";
import { appUrl, download } from "../platform/device";
import { drawPicture, pictureFile } from "../platform/picture";
import type { Picture } from "../platform/picture";
import { app, now, say, update } from "../store";
import { WeekChart } from "./charts";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

const dayMonth = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

export const milestoneText = (name: p.TrackName, step: number) =>
  name === "hours" ? `${plural(step, "hour")} of focus` : name === "streak" ? `${step} days in a row` : `${plural(step, "timer")} finished`;

const icons = { hours: "timer", streak: "streak", finished: "check" } as const;

export function Milestones() {
  return (
    <section class="facts milestones">
      <h2>Milestones</h2>
      <ul>
        {p.tracks(app.value.history).map((t) => {
          const aim = t.next ?? t.reached.at(-1)!;
          const have = t.name === "hours" ? Math.floor(t.value * 10) / 10 : t.value;
          return (
            <li key={t.name}>
              <Icon name={icons[t.name]} />
              <span>
                <strong>{milestoneText(t.name, aim)}</strong>
                <progress max={aim} value={Math.min(aim, t.value)} aria-label={milestoneText(t.name, aim)} />
                <small>{t.next === null ? "Every milestone reached" : `${have} so far`}{t.next !== null && t.reached.length > 0 && `, last reached ${t.reached.at(-1)}`}</small>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One week, Monday to Sunday, with the week before to compare. */
export function WeekDialog({ start, onClose }: { start: Date; onClose: () => void }) {
  const { history, settings } = app.value;
  const [monday, setMonday] = useState(start);
  const [sharing, setSharing] = useState(false);
  const current = p.weekStart(now.value).getTime();
  const isCurrent = monday.getTime() === current;
  const week = p.weekOf(history, monday);
  const sunday = week.days[6]!.date;
  const title = isCurrent ? "This week" : monday.getTime() === p.weekStart(now.value, -1).getTime() ? "Last week" : `Week of ${dayMonth(monday)}`;
  const change = week.ms - week.previousMs;
  const first = history[0]?.startedAt ?? now.value;

  if (sharing) {
    return (
      <ShareDialog onClose={onClose} picture={{
        small: `${dayMonth(monday)} to ${dayMonth(sunday)}`, big: duration(week.ms), line: "of focus",
        bars: week.days.map((d) => ({ label: d.date.toLocaleDateString(undefined, { weekday: "short" }), ms: d.ms })),
        facts: [`${plural(week.sessions, "session")} on ${plural(week.activeDays, "day")}`],
      }} />
    );
  }
  return (
    <Dialog key="week" title={title} onClose={onClose}>
      <div class="week-review">
        <strong>{duration(week.ms)}</strong>
        <p>of focus, {dayMonth(monday)} to {dayMonth(sunday)}</p>
      </div>
      <WeekChart days={week.days} goalMs={settings.goalMinutes * MINUTE} title="Focus time by day" />
      <ul class="week-facts">
        <li>{plural(week.sessions, "session")} on {plural(week.activeDays, "day")}</li>
        {week.best && <li>Best day: {week.best.date.toLocaleDateString(undefined, { weekday: "long" })}, {duration(week.best.ms)}</li>}
        {!isCurrent && week.previousMs > 0 && Math.abs(change) >= MINUTE && <li>{duration(Math.abs(change))} {change > 0 ? "more" : "less"} than the week before</li>}
      </ul>
      {week.ms >= MINUTE && <button class="button" onClick={() => setSharing(true)}><Icon name="share" size={20} />Make a picture</button>}
      <div class="pair">
        <button class="button quiet" disabled={monday.getTime() <= first} onClick={() => setMonday(p.weekStart(monday.getTime(), -1))}>Earlier</button>
        <button class="button quiet" disabled={isCurrent} onClick={() => setMonday(p.weekStart(monday.getTime(), 1))}>Later</button>
      </div>
    </Dialog>
  );
}

export function ShareDialog({ picture, onClose }: { picture: Omit<Picture, "link">; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    drawPicture(canvas.current!, { ...picture, link: appUrl().replace(/^https?:\/\/|\/$/g, "") });
    // Made ahead of time: iPhones only open the share sheet straight from a tap.
    void pictureFile(canvas.current!).then(setFile).catch(() => say("This browser couldn't make the picture.", "bad"));
  }, []);
  const canShare = file !== null && navigator.canShare?.({ files: [file] }) === true;
  return (
    <Dialog key="share" title="Your picture" onClose={onClose}>
      <canvas ref={canvas} class="picture" role="img" aria-label={`${picture.small}: ${picture.big} ${picture.line}. ${picture.facts.join(". ")}`} />
      <p class="muted">Made on this device. It doesn't show what you worked on, and goes nowhere unless you send it.</p>
      {canShare && <button class="button" onClick={() => void navigator.share({ files: [file!] }).catch(() => {})}><Icon name="share" size={20} />Share</button>}
      <button class={canShare ? "button quiet" : "button"} disabled={!file} onClick={() => download(file!.name, file!)}>Save the picture</button>
    </Dialog>
  );
}

/** A quiet chip on the Focus page, once a week. */
export function WeekChip() {
  const [open, setOpen] = useState<Date | null>(null);
  const start = p.weekToReview(app.value, now.value);
  const show = (date: Date) => {
    setOpen(date);
    update((state) => p.markReviewed(state, date));
  };
  return (
    <>
      {start && <button class="chip week-chip" onClick={() => show(start)}><Icon name="chart" size={18} />Last week</button>}
      {open && <WeekDialog start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
