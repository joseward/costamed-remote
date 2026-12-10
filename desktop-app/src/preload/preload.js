const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("costamedAPI", {
  getSystemInfo: () => ipcRenderer.invoke("get-system-info"),
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  selectCaptureSource: (sourceId, displayId) =>
    ipcRenderer.invoke("select-capture-source", { sourceId, displayId }),
  setAudioLoopback: (enabled) => ipcRenderer.invoke("set-audio-loopback", enabled),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  toggleFullscreen: () => ipcRenderer.invoke("toggle-fullscreen"),
  showWindow: () => ipcRenderer.invoke("show-window"),
  minimizeWindow: () => ipcRenderer.invoke("minimize-window"),
  setViewerKeyboardHook: (enabled) => ipcRenderer.invoke("set-viewer-keyboard-hook", enabled),
  onHookKey: (callback) => {
    const listener = (_event, evt) => callback(evt);
    ipcRenderer.on("hook-key", listener);
    return () => ipcRenderer.removeListener("hook-key", listener);
  },
  setSessionId: (formattedId) => ipcRenderer.invoke("set-session-id", formattedId),
  setAutoStart: (enabled) => ipcRenderer.invoke("set-auto-start", enabled),
  injectInput: (event) => ipcRenderer.send("inject-input", event),

  // Ajustes de Seguridad
  securityGet: () => ipcRenderer.invoke("security-get"),
  securityUpdate: (patch) => ipcRenderer.invoke("security-update", patch),
  securitySetPassword: (password) => ipcRenderer.invoke("security-set-password", password),
  securityClearPassword: () => ipcRenderer.invoke("security-clear-password"),
  securityEvaluateIncoming: (req) => ipcRenderer.invoke("security-evaluate-incoming", req),
  securityLockWindows: () => ipcRenderer.invoke("security-lock-windows"),

  // Ajustes de Privacidad / Perfil e ID Semanal
  profileGet: () => ipcRenderer.invoke("profile-get"),
  profileUpdate: (patch) => ipcRenderer.invoke("profile-update", patch),
  profilePickAvatar: () => ipcRenderer.invoke("profile-pick-avatar"),
  weeklyIdGet: () => ipcRenderer.invoke("weekly-id-get"),
  weeklyIdSave: (id, forceReset = false) => ipcRenderer.invoke("weekly-id-save", { id, forceReset }),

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
