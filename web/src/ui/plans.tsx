import { useState } from "preact/hooks";
import { duration } from "../core/format";
import { answerPlan, calendarFile, dayStart, duePlan, googleCalendarLink, nextStart, overlaps, startsItself, totalMinutes } from "../core/plans";
import { MINUTE } from "../core/session";
import type { Plan, Profile } from "../core/types";
import { launch } from "../launch";
import { linked } from "../planlink";
import { appUrl, blockerStarts, blockerVersion, saveOrShare } from "../platform/device";
import { app, isTouch, now, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { locale, t } from "../core/words";
import { tx } from "./tx";

// 4 January 2026 was a Sunday.
const dayName = (day: number) => new Date(2026, 0, 4 + day).toLocaleDateString(locale(), { weekday: "short" });
const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const timeText = (date: Date) => date.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });

/** "today 16:00", "Mon 16:00" */
export function whenText(at: Date, from: number): string {
  const today = new Date(from).toDateString() === at.toDateString();
  return `${today ? t`today` : dayName(at.getDay())} ${timeText(at)}`;
}

function daysText(days: number[]): string {
  const key = [...days].sort().join("");
  if (key === "0123456") return t`Every day`;
  if (key === "12345") return t`Weekdays`;
  if (key === "06") return t`Weekends`;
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
  const [auto, setAuto] = useState(blockerStarts.value);
  const timed = profiles.find((p) => p.id === profileId)?.minutes !== null;

  const add = (event: Event) => {
    event.preventDefault();
    const plan: Plan = { id: crypto.randomUUID(), profileId, days: [...days].sort(), time, auto: auto && timed, answeredAt: Date.now() };
    update((state) => ({ ...state, plans: [...state.plans, plan] }));
    setMade(plan);
    setAdding(false);
  };
  const clash = (plan: Plan) => {
    const other = overlaps(app.value, plan);
    const name = other && profiles.find((p) => p.id === other.profileId)?.name;
    return name ? <p class="notice">{t`This runs into ${name} at ${timeText(nextStart(other, now.value))}. Whichever starts first runs, and the other is skipped.`}</p> : null;
  };
  const setPlanAuto = (plan: Plan, on: boolean) =>
    update((state) => ({ ...state, plans: state.plans.map((p) => (p.id === plan.id ? { ...p, auto: on, answeredAt: Date.now() } : p)) }));
  const remove = (plan: Plan) => {
    update((state) => ({ ...state, plans: state.plans.filter((p) => p.id !== plan.id) }));
    say(t`Removed here. If it's in your calendar, delete it there too.`);
    if (plans.length === 1) setAdding(true);
  };

  if (made) {
    const chosen = profiles.find((p) => p.id === made.profileId)!;
    const when = t`${chosen.name}, ${daysText(made.days).toLowerCase()} at ${timeText(nextStart(made, now.value))}.`;
    if (startsItself(made, chosen) && blockerStarts.value) {
      return (
        <Dialog key="made" title={t`Planned`} onClose={onClose}>
          <p>{when} {t`Its websites are blocked on time in this browser, even with this page closed. Open this page during it to count it in Insights, or to end it early.`}</p>
          <button class="button" onClick={onClose}>{t`Done`}</button>
          <details>
            <summary>{t`Get a calendar reminder too`}</summary>
            <CalendarButtons plan={made} chosen={chosen} />
          </details>
        </Dialog>
      );
    }
    return (
      <Dialog key="made" title={t`Get reminded`} onClose={onClose}>
        <p>{when} {t`A web page can't wake your phone, so let your calendar do it. The reminder has a link that opens straight to Start.`}</p>
        <CalendarButtons plan={made} chosen={chosen} />
        <button class="button quiet" onClick={onClose}>{t`Done`}</button>
      </Dialog>
    );
  }
  if (adding) {
    return (
      <Dialog key="add" title={t`Plan a time`} onClose={onClose}>
        <form class="form" onSubmit={add}>
          <label>{t`Profile`}
            <select value={profileId} onChange={(e) => setProfileId(e.currentTarget.value)}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.minutes === null ? t`no timer` : duration(totalMinutes(p) * MINUTE)})</option>)}
            </select>
          </label>
          <fieldset>
            <legend>{t`Days`}</legend>
            <div class="days-pick">
              {weekOrder.map((d) => (
                <button type="button" key={d} class={days.includes(d) ? "on" : ""} aria-pressed={days.includes(d)}
                  onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{dayName(d)}</button>
              ))}
            </div>
          </fieldset>
          <label>{t`Time`}<input type="time" required value={time} onInput={(e) => setTime(e.currentTarget.value.slice(0, 5))} /></label>
          {timed && (
            <div>
              <label class="switch"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.currentTarget.checked)} />{t`Start by itself`}</label>
              <p class="muted"><AutoNote /></p>
              {auto && days.length > 0 && time && clash({ id: "", profileId, days, time, auto, answeredAt: 0 })}
            </div>
          )}
          <button class="button" disabled={!days.length || !time}>{t`Save`}</button>
        </form>
      </Dialog>
    );
  }
  return (
    <Dialog key="list" title={t`Planned times`} onClose={onClose}>
      <ul class="list">
        {plans.map((plan) => {
          const chosen = profiles.find((p) => p.id === plan.profileId);
          const name = chosen?.name ?? t`Deleted profile`;
          return (
            <li key={plan.id}>
              <Icon name={chosen?.icon ?? "calendar"} />
              <span><strong>{name}</strong><small>{daysText(plan.days)}, {timeText(nextStart(plan, now.value))}</small>
                {chosen && chosen.minutes !== null && <label class="switch"><input type="checkbox" checked={plan.auto} onChange={(e) => setPlanAuto(plan, e.currentTarget.checked)} />{t`Start by itself`}</label>}
              </span>
              {chosen && <button class="round" onClick={() => setMade(plan)} aria-label={t`Add ${name} to a calendar`}><Icon name="calendar" size={20} /></button>}
              <button class="round" onClick={() => remove(plan)} aria-label={t`Remove ${name}, ${daysText(plan.days)}`}><Icon name="trash" size={20} /></button>
            </li>
          );
        })}
      </ul>
      <button class="button quiet" onClick={() => setAdding(true)}><Icon name="plus" size={20} />{t`Plan another`}</button>
      <Holiday />
    </Dialog>
  );
}

const dateText = (time: number) => new Date(time).toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
/** "2026-01-12", which is what date boxes use. */
const dateValue = (time: number) => {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Turns every plan off until a day, so nobody has to delete them and set them up again. */
function Holiday() {
  const { pausedUntil } = app.value;
  const tomorrow = dateValue(now.value + 24 * 60 * MINUTE);
  const [back, setBack] = useState(() => dateValue(Date.now() + 8 * 24 * 60 * MINUTE));
  const pause = (until: number) => update((state) => ({ ...state, pausedUntil: until }));
  if (pausedUntil > now.value) {
    return (
      <div class="notice stack">
        <p>{t`All plans are paused. They're back on ${dateText(pausedUntil)}.`}</p>
        <button class="button quiet" onClick={() => pause(Date.now())}>{t`Turn them on now`}</button>
      </div>
    );
  }
  const until = dayStart(back);
  const save = (event: Event) => { event.preventDefault(); if (until !== null && until > now.value) pause(until); };
  return (
    <details>
      <summary>{t`Going away?`}</summary>
      <form class="form" onSubmit={save}>
        <label>{t`Pause every plan. They're back on`}<input type="date" required min={tomorrow} value={back} onInput={(e) => setBack(e.currentTarget.value)} /></label>
        <button class="button quiet">{t`Pause all plans`}</button>
        <p class="muted">{t`Reminders you've put in a calendar carry on. Pause those there.`}</p>
      </form>
    </details>
  );
}

/** What "Start by itself" can really do here. */
function AutoNote() {
  if (blockerStarts.value) return <>{t`Its websites are blocked on time, even with this page closed.`}</>;
  if (isTouch()) return <>{t`Only while this page is open and on screen. Otherwise, let your calendar remind you.`}</>;
  return <>{t`Only while this page is open.`}{" "}{blockerVersion.value
    ? <>{tx`${<a href="#/blocker">Update your website blocker</a>} and it also works with the page closed.`}</>
    : <>{tx`With the ${<a href="#/blocker">website blocker</a>}, sites are blocked on time even with it closed.`}</>}</>;
}

function CalendarButtons({ plan, chosen }: { plan: Plan; chosen: Profile }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const file = () => saveOrShare("offline-key-reminder.ics", new Blob([calendarFile(plan, chosen, appUrl(), Date.now())], { type: "text/calendar" }));
  return (
    <div class="stack">
      <button class="button" onClick={() => void file()}>{t`Apple, Outlook or other calendar`}</button>
      <a class="button" target="_blank" rel="noopener" href={googleCalendarLink(plan, chosen, appUrl(), Date.now(), zone)}>{t`Google Calendar`}</a>
    </div>
  );
}

/** Asks to start: when a planned time comes round with the app open, or from a calendar link. */
export function PlanPrompt() {
  const fromLink = linked.value;
  const due = duePlan(app.value, now.value, blockerStarts.value);
  const chosen = fromLink ?? due?.profile;
  if (!chosen) return null;
  const close = () => {
    linked.value = null;
    if (due) update((state) => answerPlan(state, due.plan.id, due.at));
  };
  const start = () => {
    close();
    if (!launch(chosen)) say(t`${chosen.name} has no timer and no key to end it. Set one first.`, "bad");
  };
  return (
    <Dialog title={t`Time for ${chosen.name}`} onClose={close}>
      <p>{chosen.message || t`Ready when you are.`}{chosen.minutes !== null && ` ${duration(totalMinutes(chosen) * MINUTE)}.`}</p>
      <button class="button start" onClick={start}>{t`Start ${chosen.name}`}</button>
      <button class="button quiet" onClick={close}>{t`Not now`}</button>
    </Dialog>
  );
}
