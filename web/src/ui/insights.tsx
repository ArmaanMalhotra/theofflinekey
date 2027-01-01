import { useState } from "preact/hooks";
import { duration } from "../core/format";
import { weekStart } from "../core/progress";
import { MINUTE } from "../core/session";
import * as stats from "../core/stats";
import type { Outcome, SessionRecord } from "../core/types";
import { download } from "../platform/device";
import { app, now, update } from "../store";
import { HeatMap, WeekChart } from "./charts";
import { Icon } from "./icons";
import { Milestones, WeekDialog } from "./progress";
import { go } from "./route";
import { locale, plural, t } from "../core/words";

const outcomes = (): Record<Outcome, string> => ({
  completed: t`Finished`, ended: t`Ended early`, key: t`Ended with key`, emergency: t`Emergency unlock`, limit: t`Reached 12 hours`,
});

export function Insights() {
  const { history, settings } = app.value;
  const [shown, setShown] = useState(10);
  const [reviewing, setReviewing] = useState(false);
  if (history.length === 0) {
    return (
      <main>
        <h1>{t`Insights`}</h1>
        <div class="empty-state">
          <Icon name="chart" size={48} />
          <p>{t`Your focus time, streak and history will show up here after your first session.`}</p>
          <button class="button" onClick={() => go("focus")}>{t`Start one now`}</button>
        </div>
      </main>
    );
  }
  const at = now.value;
  const goal = settings.goalMinutes * MINUTE;
  const week = stats.lastDays(history, 7, at);
  const totals = stats.totals(history);
  const hour = stats.bestHour(history);
  const profiles = stats.byProfile(history);
  const exportCsv = () => download("offline-key-history.csv", new Blob([stats.toCsv(history)], { type: "text/csv" }));

  return (
    <main>
      <h1>{t`Insights`}</h1>
      <div class="tiles">
        <Tile label={t`Today`} value={duration(week[6]!.ms)} />
        <Tile label={t`Last 7 days`} value={duration(week.reduce((sum, d) => sum + d.ms, 0))} />
        <Tile label={t`Streak`} value={plural(stats.currentStreak(history, at), "day")} note={t`Best: ${stats.bestStreak(history)}`} />
        <Tile label={t`Timers finished`} value={totals.finishedShare === null ? t`None yet` : `${Math.round(totals.finishedShare * 100)}%`} />
      </div>
      <WeekChart days={week} goalMs={goal} title={t`Focus time, last 7 days`} />
      <button class="button quiet" onClick={() => setReviewing(true)}><Icon name="chart" size={20} />{t`Week by week`}</button>
      <HeatMap days={stats.lastDays(history, 84, at)} goalMs={goal} />

      <Milestones />

      <section class="facts">
        <p>{t`${plural(totals.sessions, "session")}, ${duration(totals.focusMs)} in all.`}
          {hour !== null && t` You focus most in sessions that start around ${new Date(2026, 0, 1, hour).toLocaleTimeString(locale(), { hour: "numeric" })}.`}
          {totals.timesLeft > 0 && t` You drifted off ${plural(totals.timesLeft, "time")}.`}
          {totals.stayed > 0 && t` You went to stop and stayed ${plural(totals.stayed, "time")}.`}</p>
        {profiles.length > 1 && (
          <table>
            <thead><tr><th>{t`Profile`}</th><th>{t`Sessions`}</th><th>{t`Focus time`}</th></tr></thead>
            <tbody>{profiles.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.sessions}</td><td>{duration(p.ms)}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <h2>{t`History`}</h2>
      <ul class="list">{history.slice(-shown).reverse().map((r) => <HistoryRow key={r.id} record={r} />)}</ul>
      {history.length > shown && <button class="link center" onClick={() => setShown(shown + 30)}>{t`Show more`}</button>}
      <button class="button quiet" onClick={exportCsv}>{t`Download as a spreadsheet (CSV)`}</button>
      <p class="muted">{t`A day counts towards your streak after ${stats.streakMinutes} minutes of focus. Time you marked as distracted isn't counted.`}</p>
      {reviewing && <WeekDialog start={weekStart(at)} onClose={() => setReviewing(false)} />}
    </main>
  );
}

const Tile = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div class="tile"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>
);

function HistoryRow({ record: r }: { record: SessionRecord }) {
  const [confirming, setConfirming] = useState(false);
  const when = new Date(r.startedAt).toLocaleString(locale(), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const remove = () => update((state) => ({ ...state, history: state.history.filter((h) => h.id !== r.id) }));
  return (
    <li>
      <Icon name={r.icon} />
      <span><strong>{r.intention || r.profileName}</strong><small>{when}{r.outcome !== "completed" && ` · ${outcomes()[r.outcome]}`}</small></span>
      <b>{duration(r.focusMs)}</b>
      {confirming
        ? <button class="button danger small" onClick={remove}>{t`Delete`}</button>
        : <button class="round" onClick={() => setConfirming(true)} aria-label={t`Delete the session from ${when}`}><Icon name="trash" size={18} /></button>}
    </li>
  );
}
