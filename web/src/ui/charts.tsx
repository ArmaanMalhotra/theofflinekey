import { duration } from "../core/format";
import { MINUTE } from "../core/session";
import type { DayTotal } from "../core/stats";
import { locale, t } from "../core/words";

const dayName = (d: Date) => d.toLocaleDateString(locale(), { weekday: "short" });
const longDate = (d: Date) => d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });

/** A round axis top: 30 or 60 minutes, or whole hours. */
function axisTop(ms: number): number {
  const minutes = ms / MINUTE;
  if (minutes <= 30) return 30 * MINUTE;
  if (minutes <= 60) return 60 * MINUTE;
  const hours = Math.ceil(minutes / 60);
  return (hours + (hours % 2)) * 60 * MINUTE;
}

export function WeekChart({ days, goalMs, title }: { days: DayTotal[]; goalMs: number; title: string }) {
  const top = axisTop(Math.max(goalMs, ...days.map((d) => d.ms)));
  return (
    <figure class="chart">
      <figcaption>{title}</figcaption>
      <div class="week">
        <div class="axis" aria-hidden="true"><span>{duration(top)}</span><span>{duration(top / 2)}</span><span>0</span></div>
        <div class="plot">
          <i class="goal" style={{ bottom: `${(goalMs / top) * 100}%` }}><span>{t`Goal ${duration(goalMs)}`}</span></i>
          <ul>
            {days.map((d) => (
              <li key={d.key} tabIndex={0} aria-label={`${longDate(d.date)}: ${duration(d.ms)}`}>
                <span class="bar" style={{ height: `${(d.ms / top) * 100}%` }} />
                <span class="tip">{dayName(d.date)}: {duration(d.ms)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div class="days" aria-hidden="true">{days.map((d) => <span key={d.key}>{dayName(d.date)}</span>)}</div>
      </div>
      <details>
        <summary>{t`Show as a table`}</summary>
        <table>
          <thead><tr><th>{t`Day`}</th><th>{t`Focus time`}</th></tr></thead>
          <tbody>{days.map((d) => <tr key={d.key}><td>{longDate(d.date)}</td><td>{duration(d.ms)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Shade steps for a day: none, some, half the goal, the goal, twice the goal. */
export function level(ms: number, goalMs: number): 0 | 1 | 2 | 3 | 4 {
  if (ms < MINUTE) return 0;
  const share = ms / goalMs;
  return share >= 2 ? 4 : share >= 1 ? 3 : share >= 0.5 ? 2 : 1;
}

/** Twelve weeks, one column per week, Monday at the top. */
export function HeatMap({ days, goalMs }: { days: DayTotal[]; goalMs: number }) {
  const lead = days[0] ? (days[0].date.getDay() + 6) % 7 : 0;
  const active = days.filter((d) => d.ms >= MINUTE).length;
  return (
    <figure class="chart">
      <figcaption>{t`Last 12 weeks`}</figcaption>
      <div class="heat" role="img" aria-label={t`Calendar of the last 12 weeks. You focused on ${active} of ${days.length} days.`}>
        {Array.from({ length: lead }, (_, i) => <i key={`x${i}`} class="empty" />)}
        {days.map((d) => <i key={d.key} class={`l${level(d.ms, goalMs)}`}><span class="tip">{d.date.toLocaleDateString(locale(), { day: "numeric", month: "short" })}: {duration(d.ms)}</span></i>)}
      </div>
      <div class="heat-key" aria-hidden="true">{t`Less`}<i class="l0" /><i class="l1" /><i class="l2" /><i class="l3" /><i class="l4" />{t`More`}</div>
    </figure>
  );
}
