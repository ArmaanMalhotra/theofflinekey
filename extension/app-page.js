// Runs only on The Offline Key's own page. Passes the saved session to the background worker.
const send = () => {
  // An older copy of this script outlives an extension update, with nothing left to talk to.
  if (!chrome.runtime?.id) return;
  chrome.runtime.sendMessage({ type: "state", json: localStorage.getItem("offlinekey.state"), language: document.documentElement.dataset.offlineKeyLanguage }).catch(() => {});
};
/** Tells the app when blocking began for a planned session it's about to join. */
const showSince = (since) => { if (since) document.documentElement.dataset.offlineKeySince = since; };

// A private window has its own empty copy of the app. It isn't the one that decides what's blocked.
if (!chrome.extension.inIncognitoContext) {
  document.documentElement.dataset.offlineKeyBlocker = chrome.runtime.getManifest().version;
  void chrome.storage.local.get("since").then(({ since }) => showSince(since));
  chrome.storage.onChanged.addListener(({ since }) => showSince(since?.newValue));
  addEventListener("offlinekey:change", send);
  addEventListener("storage", (event) => {
    if (event.key === "offlinekey.state" || event.key === null) send();
  });
  send();
}
