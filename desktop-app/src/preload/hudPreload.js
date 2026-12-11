const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("hudAPI", {
  onInit: (cb) => ipcRenderer.on("hud-init", (_e, data) => cb(data)),
  onChatIncoming: (cb) => ipcRenderer.on("hud-chat-incoming", (_e, msg) => cb(msg)),
  onLockState: (cb) => ipcRenderer.on("hud-lock-state", (_e, locked) => cb(locked)),
  onWhiteboardCmd: (cb) => ipcRenderer.on("wb-cmd", (_e, cmd) => cb(cmd)),
  toggleChat: (expanded) => ipcRenderer.send("hud-toggle-chat", expanded),
  sendChat: (text) => ipcRenderer.send("hud-send-chat", text),
  disconnect: () => ipcRenderer.send("hud-disconnect"),
  openMain: () => ipcRenderer.send("hud-open-main"),
});
