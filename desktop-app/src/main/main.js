const { app, BrowserWindow, desktopCapturer, ipcMain, screen, session, clipboard } = require("electron");
const os = require("os");
const path = require("path");
const { InputController } = require("./inputController");
const { UpdateManager } = require("./updateManager");

let mainWindow = null;
const inputController = new InputController();
let updateManager = null;
let selectedCaptureSourceId = null;
let selectedCaptureDisplayId = null;

// Prevent multiple instances during updates
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  // Allow second instance ONLY if user explicitly passes --allow-multi (for local testing)
  if (!process.argv.includes("--allow-multi")) {
    // Allow local multi-window testing in dev mode; enforce single instance in packaged .exe
    if (app.isPackaged) {
      app.quit();
    }
  }
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// Low-latency Chromium / WebRTC tuning for Windows 10+
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-background-timer-throttling");
app.commandLine.appendSwitch("webrtc-max-cpu-consumption-percentage", "100");

function createWindow() {
  const iconPath = path.join(__dirname, "..", "..", "assets", "icon.ico");
  mainWindow = new BrowserWindow({
    width: 960,
    height: 620,
    minWidth: 820,
    minHeight: 540,
    title: "Costamed Remote",
    icon: iconPath,
    backgroundColor: "#f4f6f8",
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

  updateManager = new UpdateManager({
    onStatusChange: (state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("update-status", state);
      }
    },
    onBeforeQuitForUpdate: () => {
      updateManager?.stopScheduler();
      inputController.stop();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.removeAllListeners("close");
        mainWindow.destroy();
      }
    },
  });

  createWindow();
  updateManager.startDailyScheduler();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  updateManager?.stopScheduler();
  inputController.stop();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  updateManager?.stopScheduler();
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
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    defaultServerUrl: process.env.COSTAMED_SIGNAL_URL || "wss://costamed-remote-signaling.onrender.com",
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

// Update Center IPC
ipcMain.handle("updater-get-state", () => updateManager?.getState());
ipcMain.handle("updater-check", () => updateManager?.checkForUpdates(true));
ipcMain.handle("updater-download", () => updateManager?.downloadUpdate());
ipcMain.handle("updater-install-now", () => updateManager?.quitAndInstallNow());
ipcMain.handle("updater-set-mode", (_event, mode) => updateManager?.setMode(mode));
ipcMain.handle("updater-open-releases", () => updateManager?.openReleasesPage());

// Ultra-low-latency fire-and-forget input channel (no round-trip IPC promise)
ipcMain.on("inject-input", (_event, payload) => {
  inputController.handleEvent(payload, selectedCaptureDisplayId);
});
