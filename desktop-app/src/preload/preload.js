const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("costamedAPI", {
  getSystemInfo: () => ipcRenderer.invoke("get-system-info"),
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  selectCaptureSource: (sourceId, displayId) =>
    ipcRenderer.invoke("select-capture-source", { sourceId, displayId }),
  setAudioLoopback: (enabled) => ipcRenderer.invoke("set-audio-loopback", enabled),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  clipboardReadText: () => ipcRenderer.invoke("clipboard-read-text"),
  clipboardWriteText: (text) => ipcRenderer.invoke("clipboard-write-text", text),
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

  // Host Floating HUD & Whiteboard
  hostHudShow: (payload) => ipcRenderer.invoke("host-hud-show", payload),
  hostHudChatIncoming: (msg) => ipcRenderer.invoke("host-hud-chat-incoming", msg),
  hostHudClose: () => ipcRenderer.invoke("host-hud-close"),
  hostSetLocalLock: (locked) => ipcRenderer.invoke("host-set-local-lock", locked),
  hostWhiteboardCmd: (cmd) => ipcRenderer.send("host-whiteboard-cmd", cmd),
  onHostHudChatOutgoing: (cb) => {
    const listener = (_e, text) => cb(text);
    ipcRenderer.on("host-hud-chat-outgoing", listener);
    return () => ipcRenderer.removeListener("host-hud-chat-outgoing", listener);
  },
  onHostHudDisconnect: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("host-hud-disconnect", listener);
    return () => ipcRenderer.removeListener("host-hud-disconnect", listener);
  },
  onHostLockEscaped: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("host-lock-escaped", listener);
    return () => ipcRenderer.removeListener("host-lock-escaped", listener);
  },

  // Historial y Favoritos
  historyList: () => ipcRenderer.invoke("history-list"),
  historyRecord: (entry) => ipcRenderer.invoke("history-record", entry),
  historyToggleFav: (id) => ipcRenderer.invoke("history-toggle-fav", id),
  historySetAlias: (id, alias) => ipcRenderer.invoke("history-set-alias", { id, alias }),
  historyRemove: (id) => ipcRenderer.invoke("history-remove", id),

  // Transferencia de Archivos P2P y Grabación Local
  filesPickToSend: () => ipcRenderer.invoke("files-pick-to-send"),
  filesRegisterDrop: (paths) => ipcRenderer.invoke("files-register-drop", paths),
  filesReadChunk: (filePath, offset, length) => ipcRenderer.invoke("files-read-chunk", { filePath, offset, length }),
  filesBeginReceive: (transferId, fileName, totalSize) =>
    ipcRenderer.invoke("files-begin-receive", { transferId, fileName, totalSize }),
  filesWriteChunk: (transferId, data) => ipcRenderer.invoke("files-write-chunk", { transferId, data }),
  filesFinishReceive: (transferId, aborted = false) =>
    ipcRenderer.invoke("files-finish-receive", { transferId, aborted }),
  filesOpenFolder: (kind) => ipcRenderer.invoke("files-open-folder", kind),
  recordingSave: (data, peerName) => ipcRenderer.invoke("recording-save", { data, peerName }),

  // Elevación UAC / Servicio Windows
  elevationRestartAsAdmin: () => ipcRenderer.invoke("elevation-restart-as-admin"),
  elevationToggleService: (install) => ipcRenderer.invoke("elevation-toggle-service", install),

  // Ajustes de Seguridad y Perfiles de Permiso
  securityGet: () => ipcRenderer.invoke("security-get"),
  securityUpdate: (patch) => ipcRenderer.invoke("security-update", patch),
  securityProfileUpdate: (profileId, patch) => ipcRenderer.invoke("security-profile-update", { profileId, patch }),
  securityProfileCreate: (name) => ipcRenderer.invoke("security-profile-create", name),
  securityProfileDelete: (profileId) => ipcRenderer.invoke("security-profile-delete", profileId),
  securityProfileSetPassword: (profileId, password) =>
    ipcRenderer.invoke("security-profile-set-password", { profileId, password }),
  securityProfileClearPassword: (profileId) => ipcRenderer.invoke("security-profile-clear-password", profileId),
  securitySetActiveProfile: (profileId) => ipcRenderer.invoke("security-set-active-profile", profileId),
  securityEvaluateIncoming: (req) => ipcRenderer.invoke("security-evaluate-incoming", req),
  securityLockWindows: () => ipcRenderer.invoke("security-lock-windows"),
  securityAuditGet: (limit) => ipcRenderer.invoke("security-audit-get", limit),
  securityAuditClear: () => ipcRenderer.invoke("security-audit-clear"),
  securityAuditLog: (entry) => ipcRenderer.invoke("security-audit-log", entry),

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
