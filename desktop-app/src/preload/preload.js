const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("costamedAPI", {
  getSystemInfo: () => ipcRenderer.invoke("get-system-info"),
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  selectCaptureSource: (sourceId, displayId) =>
    ipcRenderer.invoke("select-capture-source", { sourceId, displayId }),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  toggleFullscreen: () => ipcRenderer.invoke("toggle-fullscreen"),
  injectInput: (event) => ipcRenderer.send("inject-input", event),
});
