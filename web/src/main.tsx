import { render } from "preact";
import { useState } from "preact/hooks";
import { duration } from "./core/format";
import { newMilestones } from "./core/progress";
import { currentStreak } from "./core/stats";
import { runEffects } from "./effects";
import { handleSharedLink } from "./incoming";
import { handleKeyLink } from "./keyturn";
import { handleStartLink } from "./planlink";
import { app, now, outdated, saveFailed, session, toast, update } from "./store";
import "./style.css";
import { applyUpdate, getLatest, registerWorker, updateReady, watchVersions } from "./sw-client";
import { Dialog } from "./ui/dialog";
import { Home } from "./ui/home";
import { Icon } from "./ui/icons";
import { Insights } from "./ui/insights";
import { NewKeyDialog } from "./ui/key-dialogs";
import { Keys } from "./ui/keys";
import { LockView, OlderTabNotice } from "./ui/lock-view";
import { About, Blocker } from "./ui/pages";
import { PlanPrompt } from "./ui/plans";
import { milestoneText, ShareDialog } from "./ui/progress";
import { page } from "./ui/route";
import { IncomingDialog } from "./ui/share";
import { Settings } from "./ui/settings";

const views = { focus: Home, insights: Insights, keys: Keys, settings: Settings, about: About, blocker: Blocker };
const tabs = [
  { page: "focus", icon: "timer", label: "Focus" },
  { page: "insights", icon: "chart", label: "Insights" },
  { page: "keys", icon: "key", label: "Keys" },
  { page: "settings", icon: "gear", label: "Settings" },
] as const;

function App() {
  const current = session.value;
  const View = views[page.value];
  if (outdated.value) {
    return (
      <main>
        <h1>Reload to carry on</h1>
        <p>A newer version of The Offline Key is open in another tab. Your data{current && " and your running session"} {current ? "are" : "is"} safe, and this tab won't change anything.</p>
        <button class="button" onClick={() => void getLatest()}>Reload</button>
        <p class="muted">Still here after reloading? Check you're online and try again.</p>
      </main>
    );
  }
  return (
    <>
      {current ? <LockView session={current} /> : (
        <div class="shell">
          <nav class="tabs" aria-label="Main">
            {tabs.map((tab) => (
              <a key={tab.page} href={`#/${tab.page}`} aria-current={page.value === tab.page ? "page" : undefined}>
                <Icon name={tab.icon} />{tab.label}
              </a>
            ))}
          </nav>
          {saveFailed.value && <p class="notice bad" role="alert">This browser isn't letting the app save. Sessions work, but they'll be gone when you close the tab.</p>}
          <OlderTabNotice />
          {updateReady.value && <p class="notice">A new version is ready. <button class="link" onClick={applyUpdate}>Update now</button></p>}
          <View />
          <Summary />
          <NewKeyDialog />
          <IncomingDialog />
          {app.value.summaryId === null && <PlanPrompt />}
        </div>
      )}
      <div class="toasts" role="status">{toast.value && <p class={`toast ${toast.value.tone}`}>{toast.value.text}</p>}</div>
    </>
  );
}

function Summary() {
  const { summaryId, history } = app.value;
  const [sharing, setSharing] = useState("");
  const record = summaryId === null ? undefined : history.find((r) => r.id === summaryId);
  if (!record) return null;
  const close = () => update((state) => ({ ...state, summaryId: null }));
  const streak = currentStreak(history, now.value);
  const done = record.outcome === "completed" || record.outcome === "limit";
  const milestones = newMilestones(history, record.id);
  if (sharing === record.id) {
    return (
      <ShareDialog onClose={close} picture={{
        small: record.profileName, big: duration(record.focusMs), line: "of focus", bars: [],
        facts: [...(streak > 1 ? [`${streak} days in a row`] : []), ...milestones.map((m) => `Milestone: ${milestoneText(m.name, m.step)}`)],
      }} />
    );
  }
  return (
    <Dialog key="summary" title={done ? "Session finished" : "Session ended"} onClose={close}>
      <div class="summary">
        <span class="badge"><Icon name={done ? "check" : record.icon} size={40} /></span>
        <strong>{duration(record.focusMs)}</strong>
        <p>of focus{record.intention && <> on “{record.intention}”</>}</p>
        <ul>
          {streak > 0 && <li><Icon name="streak" size={20} />{streak === 1 ? "Day one of a new streak" : `${streak} days in a row`}</li>}
          {milestones.map((m) => <li key={m.name}><Icon name="star" size={20} />Milestone: {milestoneText(m.name, m.step)}</li>)}
          {record.timesLeft > 0 && <li><Icon name="phone" size={20} />You left {record.timesLeft === 1 ? "once" : `${record.timesLeft} times`}</li>}
          {record.stayed > 0 && <li><Icon name="check" size={20} />You went to stop {record.stayed === 1 ? "once" : `${record.stayed} times`}, and stayed</li>}
          {record.outcome === "emergency" && <li><a href="#/keys" onClick={close}>Lost your key? Replace it</a></li>}
          {record.outcome === "key" && <li><Icon name="key" size={20} />You walked to your key to stop</li>}
        </ul>
        <button class="button" onClick={close}>Done</button>
        <button class="link" onClick={() => setSharing(record.id)}><Icon name="share" size={18} />Make a picture</button>
      </div>
    </Dialog>
  );
}

runEffects();
const readLink = () => {
  void handleKeyLink();
  handleStartLink();
  handleSharedLink();
};
readLink();
window.addEventListener("hashchange", readLink);
render(<App />, document.getElementById("app")!);
registerWorker();
watchVersions();
