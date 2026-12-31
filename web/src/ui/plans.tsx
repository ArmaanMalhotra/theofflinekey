import { useState } from "preact/hooks";
import { duration } from "../core/format";
import { answerPlan, calendarFile, duePlan, googleCalendarLink, nextStart, totalMinutes } from "../core/plans";
import { MINUTE } from "../core/session";
import type { Plan, Profile } from "../core/types";
import { launch } from "../launch";
import { linked } from "../planlink";
import { appUrl, saveOrShare } from "../platform/device";
import { app, now, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";

// 4 January 2026 was a Sunday.
const dayName = (day: number) => new Date(2026, 0, 4 + day).toLocaleDateString(undefined, { weekday: "short" });
const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const timeText = (date: Date) => date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** "today 16:00", "Mon 16:00" */
export function whenText(at: Date, from: number): string {
  const today = new Date(from).toDateString() === at.toDateString();
  return `${today ? "today" : dayName(at.getDay())} ${timeText(at)}`;
}

function daysText(days: number[]): string {
  const key = [...days].sort().join("");
  if (key === "0123456") return "Every day";
  if (key === "12345") return "Weekdays";
  if (key === "06") return "Weekends";
  return weekOrder.filter((d) => days.includes(d)).map((d) => dayName(d)).join(", ");
}

/** Plans live in the person's own calendar, because a web page can't wake a phone by itself. */
export function PlanDialog({ onClose }: { onClose: () => void }) {
  const { plans, profiles } = app.value;
  const [adding, setAdding] = useState(plans.length === 0);
  const [made, setMade] = useState<Plan | null>(null);
  const [profileId, setProfileId] = useState(profile.value.id);
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [time, setTime] = useState("16:00");

  const add = (event: Event) => {
    event.preventDefault();
    const plan: Plan = { id: crypto.randomUUID(), profileId, days: [...days].sort(), time, answeredAt: 0 };
    update((state) => ({ ...state, plans: [...state.plans, plan] }));
    setMade(plan);
    setAdding(false);
  };
  const remove = (plan: Plan) => {
    update((state) => ({ ...state, plans: state.plans.filter((p) => p.id !== plan.id) }));
    say("Removed here. If it's in your calendar, delete it there too.");
    if (plans.length === 1) setAdding(true);
  };

  if (made) {
    const chosen = profiles.find((p) => p.id === made.profileId)!;
    return (
      <Dialog key="made" title="Get reminded" onClose={onClose}>
        <p>{chosen.name}, {daysText(made.days).toLowerCase()} at {timeText(nextStart(made, now.value))}. A web page can't wake your phone, so let your calendar do it. The reminder has a link that opens straight to Start.</p>
        <CalendarButtons plan={made} chosen={chosen} />
        <button class="button quiet" onClick={onClose}>Done</button>
      </Dialog>
    );
  }
  if (adding) {
    return (
      <Dialog key="add" title="Plan a time" onClose={onClose}>
        <form class="form" onSubmit={add}>
          <label>Profile
            <select value={profileId} onChange={(e) => setProfileId(e.currentTarget.value)}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.minutes === null ? "no timer" : duration(totalMinutes(p) * MINUTE)})</option>)}
            </select>
          </label>
          <fieldset>
            <legend>Days</legend>
            <div class="days-pick">
              {weekOrder.map((d) => (
                <button type="button" key={d} class={days.includes(d) ? "on" : ""} aria-pressed={days.includes(d)}
                  onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{dayName(d)}</button>
              ))}
            </div>
          </fieldset>
          <label>Time<input type="time" required value={time} onInput={(e) => setTime(e.currentTarget.value.slice(0, 5))} /></label>
          <button class="button" disabled={!days.length || !time}>Save</button>
        </form>
      </Dialog>
    );
  }
  return (
    <Dialog key="list" title="Planned times" onClose={onClose}>
      <ul class="list">
        {plans.map((plan) => {
          const chosen = profiles.find((p) => p.id === plan.profileId);
          const name = chosen?.name ?? "Deleted profile";
          return (
            <li key={plan.id}>
              <Icon name={chosen?.icon ?? "calendar"} />
              <span><strong>{name}</strong><small>{daysText(plan.days)}, {timeText(nextStart(plan, now.value))}</small></span>
              {chosen && <button class="round" onClick={() => setMade(plan)} aria-label={`Add ${name} to a calendar`}><Icon name="calendar" size={20} /></button>}
              <button class="round" onClick={() => remove(plan)} aria-label={`Remove ${name}, ${daysText(plan.days)}`}><Icon name="trash" size={20} /></button>
            </li>
          );
        })}
      </ul>
      <button class="button quiet" onClick={() => setAdding(true)}><Icon name="plus" size={20} />Plan another</button>
    </Dialog>
  );
}

function CalendarButtons({ plan, chosen }: { plan: Plan; chosen: Profile }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const file = () => saveOrShare("offline-key-reminder.ics", new Blob([calendarFile(plan, chosen, appUrl(), Date.now())], { type: "text/calendar" }));
  return (
    <div class="stack">
      <button class="button" onClick={() => void file()}>Apple, Outlook or other calendar</button>
      <a class="button" target="_blank" rel="noopener" href={googleCalendarLink(plan, chosen, appUrl(), Date.now(), zone)}>Google Calendar</a>
    </div>
  );
}

/** Asks to start: when a planned time comes round with the app open, or from a calendar link. */
export function PlanPrompt() {
  const fromLink = linked.value;
  const due = duePlan(app.value, now.value);
  const chosen = fromLink ?? due?.profile;
  if (!chosen) return null;
  const close = () => {
    linked.value = null;
    if (due) update((state) => answerPlan(state, due.plan.id, due.at));
  };
  const start = () => {
    close();
    if (!launch(chosen)) say(`${chosen.name} has no timer and no key to end it. Set one first.`, "bad");
  };
  return (
    <Dialog title={`Time for ${chosen.name}`} onClose={close}>
      <p>{chosen.message || "Ready when you are."}{chosen.minutes !== null && ` ${duration(totalMinutes(chosen) * MINUTE)}.`}</p>
      <button class="button start" onClick={start}>Start {chosen.name}</button>
      <button class="button quiet" onClick={close}>Not now</button>
    </Dialog>
  );
}
