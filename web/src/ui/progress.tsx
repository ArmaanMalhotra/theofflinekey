import { useEffect, useRef, useState } from "preact/hooks";
import { duration } from "../core/format";
import * as p from "../core/progress";
import { MINUTE } from "../core/session";
import { appUrl, download } from "../platform/device";
import { drawPicture, pictureFile } from "../platform/picture";
import type { Picture } from "../platform/picture";
import { app, now, say, update } from "../store";
import { WeekChart } from "./charts";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { locale, plural, t } from "../core/words";

const dayMonth = (d: Date) => d.toLocaleDateString(locale(), { day: "numeric", month: "short" });

export const milestoneText = (name: p.TrackName, step: number) =>
  name === "hours" ? t`${plural(step, "hour")} of focus` : name === "streak" ? t`${step} days in a row` : t`${plural(step, "timer")} finished`;

const icons = { hours: "timer", streak: "streak", finished: "check" } as const;

export function Milestones() {
  return (
    <section class="facts milestones">
      <h2>{t`Milestones`}</h2>
      <ul>
        {p.tracks(app.value.history).map((track) => {
          const aim = track.next ?? track.reached.at(-1)!;
          const have = track.name === "hours" ? Math.floor(track.value * 10) / 10 : track.value;
          return (
            <li key={track.name}>
              <Icon name={icons[track.name]} />
              <span>
                <strong>{milestoneText(track.name, aim)}</strong>
                <progress max={aim} value={Math.min(aim, track.value)} aria-label={milestoneText(track.name, aim)} />
                <small>{track.next === null ? t`Every milestone reached` : track.reached.length > 0 ? t`${have} so far, last reached ${track.reached.at(-1)!}` : t`${have} so far`}</small>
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
  const title = isCurrent ? t`This week` : monday.getTime() === p.weekStart(now.value, -1).getTime() ? t`Last week` : t`Week of ${dayMonth(monday)}`;
  const change = week.ms - week.previousMs;
  const first = history[0]?.startedAt ?? now.value;

  if (sharing) {
    return (
      <ShareDialog onClose={onClose} picture={{
        small: t`${dayMonth(monday)} to ${dayMonth(sunday)}`, big: duration(week.ms), line: t`of focus`,
        bars: week.days.map((d) => ({ label: d.date.toLocaleDateString(locale(), { weekday: "short" }), ms: d.ms })),
        facts: [t`${plural(week.sessions, "session")} on ${plural(week.activeDays, "day")}`],
      }} />
    );
  }
  return (
    <Dialog key="week" title={title} onClose={onClose}>
      <div class="week-review">
        <strong>{duration(week.ms)}</strong>
        <p>{t`of focus, ${dayMonth(monday)} to ${dayMonth(sunday)}`}</p>
      </div>
      <WeekChart days={week.days} goalMs={settings.goalMinutes * MINUTE} title={t`Focus time by day`} />
      <ul class="week-facts">
        <li>{t`${plural(week.sessions, "session")} on ${plural(week.activeDays, "day")}`}</li>
        {week.best && <li>{t`Best day: ${week.best.date.toLocaleDateString(locale(), { weekday: "long" })}, ${duration(week.best.ms)}`}</li>}
        {!isCurrent && week.previousMs > 0 && Math.abs(change) >= MINUTE && <li>{change > 0 ? t`${duration(change)} more than the week before` : t`${duration(-change)} less than the week before`}</li>}
      </ul>
      {week.ms >= MINUTE && <button class="button" onClick={() => setSharing(true)}><Icon name="share" size={20} />{t`Make a picture`}</button>}
      <div class="pair">
        <button class="button quiet" disabled={monday.getTime() <= first} onClick={() => setMonday(p.weekStart(monday.getTime(), -1))}>{t`Earlier`}</button>
        <button class="button quiet" disabled={isCurrent} onClick={() => setMonday(p.weekStart(monday.getTime(), 1))}>{t`Later`}</button>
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
    void pictureFile(canvas.current!).then(setFile).catch(() => say(t`This browser couldn't make the picture.`, "bad"));
  }, []);
  const canShare = file !== null && navigator.canShare?.({ files: [file] }) === true;
  return (
    <Dialog key="share" title={t`Your picture`} onClose={onClose}>
      <canvas ref={canvas} class="picture" role="img" aria-label={`${picture.small}: ${picture.big} ${picture.line}. ${picture.facts.join(". ")}`} />
      <p class="muted">{t`Made on this device. It doesn't show what you worked on, and goes nowhere unless you send it.`}</p>
      {canShare && <button class="button" onClick={() => void navigator.share({ files: [file!] }).catch(() => {})}><Icon name="share" size={20} />{t`Share`}</button>}
      <button class={canShare ? "button quiet" : "button"} disabled={!file} onClick={() => download(file!.name, file!)}>{t`Save the picture`}</button>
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
      {start && <button class="chip week-chip" onClick={() => show(start)}><Icon name="chart" size={18} />{t`Last week`}</button>}
      {open && <WeekDialog start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
