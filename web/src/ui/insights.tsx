import { useState } from "preact/hooks";
import { duration, plural } from "../core/format";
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

const outcomes: Record<Outcome, string> = {
  completed: "Finished", ended: "Ended early", key: "Ended with key", emergency: "Emergency unlock", limit: "Reached 12 hours",
};

export function Insights() {
  const { history, settings } = app.value;
  const [shown, setShown] = useState(10);
  const [reviewing, setReviewing] = useState(false);
  if (history.length === 0) {
    return (
      <main>
        <h1>Insights</h1>
        <div class="empty-state">
          <Icon name="chart" size={48} />
          <p>Your focus time, streak and history will show up here after your first session.</p>
          <button class="button" onClick={() => go("focus")}>Start one now</button>
        </div>
      </main>
    );
  }
  const t = now.value;
  const goal = settings.goalMinutes * MINUTE;
  const week = stats.lastDays(history, 7, t);
  const totals = stats.totals(history);
  const hour = stats.bestHour(history);
  const profiles = stats.byProfile(history);
  const exportCsv = () => download("offline-key-history.csv", new Blob([stats.toCsv(history)], { type: "text/csv" }));

  return (
    <main>
      <h1>Insights</h1>
      <div class="tiles">
        <Tile label="Today" value={duration(week[6]!.ms)} />
        <Tile label="Last 7 days" value={duration(week.reduce((sum, d) => sum + d.ms, 0))} />
        <Tile label="Streak" value={plural(stats.currentStreak(history, t), "day")} note={`Best: ${stats.bestStreak(history)}`} />
        <Tile label="Timers finished" value={totals.finishedShare === null ? "None yet" : `${Math.round(totals.finishedShare * 100)}%`} />
      </div>
      <WeekChart days={week} goalMs={goal} title="Focus time, last 7 days" />
      <button class="button quiet" onClick={() => setReviewing(true)}><Icon name="chart" size={20} />Week by week</button>
      <HeatMap days={stats.lastDays(history, 84, t)} goalMs={goal} />

      <Milestones />

      <section class="facts">
        <p>{plural(totals.sessions, "session")}, {duration(totals.focusMs)} in all.
          {hour !== null && ` You focus most in sessions that start around ${new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric" })}.`}
          {totals.timesLeft > 0 && ` You drifted off ${plural(totals.timesLeft, "time")}.`}
          {totals.stayed > 0 && ` You went to stop and stayed ${plural(totals.stayed, "time")}.`}</p>
        {profiles.length > 1 && (
          <table>
            <thead><tr><th>Profile</th><th>Sessions</th><th>Focus time</th></tr></thead>
            <tbody>{profiles.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.sessions}</td><td>{duration(p.ms)}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <h2>History</h2>
      <ul class="list">{history.slice(-shown).reverse().map((r) => <HistoryRow key={r.id} record={r} />)}</ul>
      {history.length > shown && <button class="link center" onClick={() => setShown(shown + 30)}>Show more</button>}
      <button class="button quiet" onClick={exportCsv}>Download as a spreadsheet (CSV)</button>
      <p class="muted">A day counts towards your streak after {stats.streakMinutes} minutes of focus. Time you marked as distracted isn't counted.</p>
      {reviewing && <WeekDialog start={weekStart(t)} onClose={() => setReviewing(false)} />}
    </main>
  );
}

const Tile = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div class="tile"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>
);

function HistoryRow({ record: r }: { record: SessionRecord }) {
  const [confirming, setConfirming] = useState(false);
  const when = new Date(r.startedAt).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const remove = () => update((state) => ({ ...state, history: state.history.filter((h) => h.id !== r.id) }));
  return (
    <li>
      <Icon name={r.icon} />
      <span><strong>{r.intention || r.profileName}</strong><small>{when}{r.outcome !== "completed" && ` · ${outcomes[r.outcome]}`}</small></span>
      <b>{duration(r.focusMs)}</b>
      {confirming
        ? <button class="button danger small" onClick={remove}>Delete</button>
        : <button class="round" onClick={() => setConfirming(true)} aria-label={`Delete the session from ${when}`}><Icon name="trash" size={18} /></button>}
    </li>
  );
}
