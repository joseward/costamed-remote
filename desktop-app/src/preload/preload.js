const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("costamedAPI", {
  getSystemInfo: () => ipcRenderer.invoke("get-system-info"),
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  selectCaptureSource: (sourceId, displayId) =>
    ipcRenderer.invoke("select-capture-source", { sourceId, displayId }),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  toggleFullscreen: () => ipcRenderer.invoke("toggle-fullscreen"),
  injectInput: (event) => ipcRenderer.send("inject-input", event),

  // Centro de Actualizaciones (GitHub Releases)
  updaterGetState: () => ipcRenderer.invoke("updater-get-state"),
  updaterCheck: () => ipcRenderer.invoke("updater-check"),
  updaterDownload: () => ipcRenderer.invoke("updater-download"),
  updaterInstallNow: () => ipcRenderer.invoke("updater-install-now"),
  updaterSetMode: (mode) => ipcRenderer.invoke("updater-set-mode", mode),
  updaterOpenReleases: () => ipcRenderer.invoke("updater-open-releases"),
  onUpdateStatus: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on("update-status", listener);
    return () => ipcRenderer.removeListener("update-status", listener);
  },
});
