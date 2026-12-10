const { app, BrowserWindow, desktopCapturer, ipcMain, screen, session, clipboard } = require("electron");
const os = require("os");
const path = require("path");
const { InputController } = require("./inputController");

let mainWindow = null;
const inputController = new InputController();
let selectedCaptureSourceId = null;
let selectedCaptureDisplayId = null;

// Low-latency Chromium / WebRTC tuning for Windows 10+
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-background-timer-throttling");
app.commandLine.appendSwitch("webrtc-max-cpu-consumption-percentage", "100");

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 880,
    minHeight: 600,
    title: "Costamed Remote",
    backgroundColor: "#0b1220",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "..", "preload", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function getDisplayList() {
  const displays = screen.getAllDisplays();
  const primaryId = String(screen.getPrimaryDisplay().id);
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: 0, height: 0 },
  });

  return sources.map((src, index) => {
    const matched = displays.find((d) => String(d.id) === String(src.display_id)) || displays[index] || displays[0];
    const isPrimary = matched ? String(matched.id) === primaryId : index === 0;
    const width = matched ? Math.round(matched.bounds.width * matched.scaleFactor) : 1920;
    const height = matched ? Math.round(matched.bounds.height * matched.scaleFactor) : 1080;

    return {
      sourceId: src.id,
      displayId: matched ? String(matched.id) : String(src.display_id || index),
      name: isPrimary ? `Pantalla ${index + 1} (Principal)` : `Pantalla ${index + 1}`,
      rawName: src.name,
      width,
      height,
      isPrimary,
    };
  });
}

app.whenReady().then(() => {
  inputController.start();

  // Hardware-accelerated screen capture handler via Electron DisplayMedia API
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 0, height: 0 },
      });

      if (!sources.length) {
        callback({});
        return;
      }

      let chosen = sources.find((s) => s.id === selectedCaptureSourceId);
      if (!chosen) {
        const primaryId = String(screen.getPrimaryDisplay().id);
        chosen = sources.find((s) => String(s.display_id) === primaryId) || sources[0];
      }

      selectedCaptureSourceId = chosen.id;
      selectedCaptureDisplayId = String(chosen.display_id || screen.getPrimaryDisplay().id);

      callback({ video: chosen });
    } catch (err) {
      console.error("[Capture] Error al seleccionar pantalla:", err);
      callback({});
    }
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  inputController.stop();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  inputController.stop();
});

// IPC Handlers
ipcMain.handle("get-system-info", () => {
  const userInfo = os.userInfo();
  return {
    hostname: os.hostname(),
    username: userInfo.username || "Usuario",
    platform: os.platform(),
    release: os.release(),
    defaultServerUrl: process.env.COSTAMED_SIGNAL_URL || "ws://localhost:9000",
  };
});

ipcMain.handle("get-displays", async () => {
  return await getDisplayList();
});

ipcMain.handle("select-capture-source", async (_event, { sourceId, displayId }) => {
  selectedCaptureSourceId = sourceId || null;
  selectedCaptureDisplayId = displayId ? String(displayId) : null;
  return { ok: true, sourceId: selectedCaptureSourceId, displayId: selectedCaptureDisplayId };
});

ipcMain.handle("copy-text", (_event, text) => {
  clipboard.writeText(String(text || ""));
  return true;
});

ipcMain.handle("toggle-fullscreen", () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

// Ultra-low-latency fire-and-forget input channel (no round-trip IPC promise)
ipcMain.on("inject-input", (_event, payload) => {
  inputController.handleEvent(payload, selectedCaptureDisplayId);
});
