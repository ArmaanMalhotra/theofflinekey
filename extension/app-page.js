// Runs only on The Offline Key's own page. Passes the saved session to the background worker.
const send = () => {
  chrome.runtime.sendMessage({ type: "state", json: localStorage.getItem("offlinekey.state") }).catch(() => {});
};
document.documentElement.dataset.offlineKeyBlocker = chrome.runtime.getManifest().version;
addEventListener("offlinekey:change", send);
addEventListener("storage", (event) => {
  if (event.key === "offlinekey.state" || event.key === null) send();
});
send();
