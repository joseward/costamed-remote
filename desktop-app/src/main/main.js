const { app, BrowserWindow, Menu, Tray, desktopCapturer, ipcMain, nativeImage, screen, session, clipboard } = require("electron");
const os = require("os");
const path = require("path");
const { InputController } = require("./inputController");
const { UpdateManager } = require("./updateManager");
const { SecurityManager } = require("./securityManager");
const { ProfileManager } = require("./profileManager");

let mainWindow = null;
let tray = null;
let isQuitting = false;
let currentSessionId = "";

const inputController = new InputController();
let updateManager = null;
let securityManager = null;
let profileManager = null;
let selectedCaptureSourceId = null;
let selectedCaptureDisplayId = null;
let audioLoopbackEnabled = true;
let viewerHookRequested = false;

function syncKeyboardHookState() {
  const shouldEnable = Boolean(
    viewerHookRequested &&
      mainWindow &&
      !mainWindow.isDestroyed() &&
      mainWindow.isFocused() &&
      mainWindow.isVisible() &&
      !mainWindow.isMinimized()
  );
  inputController.setKeyboardHook(shouldEnable);
}

const startedHidden = process.argv.includes("--hidden");

// Single instance lock: if user launches app again while running in tray, reveal window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock && !process.argv.includes("--allow-multi") && app.isPackaged) {
  app.quit();
}

app.on("second-instance", () => {
  showAndFocusWindow();
});

// Low-latency Chromium / WebRTC tuning for Windows 10+
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.commandLine.appendSwitch("disable-background-timer-throttling");
app.commandLine.appendSwitch("webrtc-max-cpu-consumption-percentage", "100");

function getIconPath(ext = "ico") {
  return path.join(__dirname, "..", "..", "assets", `icon.${ext}`);
}

function getAutoStartEnabled() {
  if (!app.isPackaged) return false;
  try {
    return Boolean(
      app.getLoginItemSettings({
        path: process.execPath,
        args: ["--hidden"],
      }).openAtLogin
    );
  } catch {
    return false;
  }
}

function setAutoStartEnabled(enabled) {
  if (!app.isPackaged) return false;
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: ["--hidden"],
    });
    rebuildTrayMenu();
    return true;
  } catch (err) {
    console.error("[AutoStart] No se pudo configurar inicio con Windows:", err.message);
    return false;
  }
}

function ensureDefaultAutoStart() {
  if (!app.isPackaged) return;
  const fs = require("fs");
  const markerPath = path.join(app.getPath("userData"), "autostart-initialized.json");
  if (!fs.existsSync(markerPath)) {
    setAutoStartEnabled(true);
    try {
      fs.writeFileSync(markerPath, JSON.stringify({ initializedAt: new Date().toISOString() }), "utf8");
    } catch {
      // ignore
    }
  }
}

function showAndFocusWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow(false);
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function rebuildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;

  const autoStart = getAutoStartEnabled();
  const menuItems = [
    {
      label: "Abrir Costamed Remote",
      click: () => showAndFocusWindow(),
    },
  ];

  if (currentSessionId) {
    menuItems.push({
      label: `Copiar mi ID (${currentSessionId})`,
      click: () => clipboard.writeText(currentSessionId),
    });
  }

  menuItems.push(
    { type: "separator" },
    {
      label: "Iniciar con Windows",
      type: "checkbox",
      checked: autoStart,
      enabled: app.isPackaged,
      click: (item) => setAutoStartEnabled(item.checked),
    },
    {
      label: "Revisar actualizaciones",
      click: () => {
        showAndFocusWindow();
        updateManager?.checkForUpdates(true);
      },
    },
    { type: "separator" },
    {
      label: "Salir por completo",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    }
  );

  tray.setContextMenu(Menu.buildFromTemplate(menuItems));
  tray.setToolTip(currentSessionId ? `Costamed Remote · ID: ${currentSessionId}` : "Costamed Remote");
}

function createTray() {
  if (tray && !tray.isDestroyed()) return;
  const icon = nativeImage.createFromPath(getIconPath("ico"));
  tray = new Tray(icon.isEmpty() ? getIconPath("png") : icon);
  tray.setToolTip("Costamed Remote");

  tray.on("click", () => showAndFocusWindow());
  tray.on("double-click", () => showAndFocusWindow());

  rebuildTrayMenu();
}

function createWindow(hideInitially = false) {
  const iconPath = getIconPath("ico");
  mainWindow = new BrowserWindow({
    width: 960,
    height: 600,
    minWidth: 820,
    minHeight: 520,
    show: !hideInitially,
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

  // Closing the window hides Costamed Remote to the Windows system tray instead of killing it
  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      inputController.setKeyboardHook(false);
      mainWindow.hide();
    }
  });

  // Immediately release native OS keyboard hook whenever user clicks away onto their own PC
  mainWindow.on("blur", () => inputController.setKeyboardHook(false));
  mainWindow.on("hide", () => inputController.setKeyboardHook(false));
  mainWindow.on("minimize", () => inputController.setKeyboardHook(false));
  mainWindow.on("focus", () => syncKeyboardHookState());

  mainWindow.on("closed", () => {
    inputController.setKeyboardHook(false);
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
  ensureDefaultAutoStart();
  securityManager = new SecurityManager();
  profileManager = new ProfileManager();
  inputController.onHookKey = (evt) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("hook-key", evt);
    }
  };
  inputController.start();

  // Hardware-accelerated screen + optional Windows WASAPI loopback audio capture
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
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

      const response = { video: chosen };
      if (request.audioRequested && audioLoopbackEnabled) {
        response.audio = "loopback";
      }
      callback(response);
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
      // Allow real app exit without destroying mainWindow prematurely (so quitAndInstall controls shutdown + relaunch)
      isQuitting = true;
      updateManager?.stopScheduler();
      inputController.stop();
      if (tray && !tray.isDestroyed()) {
        tray.destroy();
        tray = null;
      }
    },
  });

  createTray();
  createWindow(startedHidden);
  updateManager.startDailyScheduler();

  app.on("activate", () => {
    showAndFocusWindow();
  });
});

app.on("window-all-closed", () => {
  if (isQuitting && process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  isQuitting = true;
  updateManager?.stopScheduler();
  inputController.stop();
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
    tray = null;
  }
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
    autoStart: getAutoStartEnabled(),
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

ipcMain.handle("set-audio-loopback", (_event, enabled) => {
  audioLoopbackEnabled = Boolean(enabled);
  return audioLoopbackEnabled;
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

ipcMain.handle("show-window", () => {
  showAndFocusWindow();
  return true;
});

ipcMain.handle("minimize-window", () => {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    mainWindow.minimize();
  }
  return true;
});

ipcMain.handle("set-viewer-keyboard-hook", (_event, enabled) => {
  viewerHookRequested = Boolean(enabled);
  syncKeyboardHookState();
  return viewerHookRequested;
});

ipcMain.handle("set-session-id", (_event, formattedId) => {
  currentSessionId = String(formattedId || "");
  rebuildTrayMenu();
  return true;
});

ipcMain.handle("set-auto-start", (_event, enabled) => {
  setAutoStartEnabled(Boolean(enabled));
  return getAutoStartEnabled();
});

// Security Settings IPC
ipcMain.handle("security-get", () => securityManager?.getPublicSettings());
ipcMain.handle("security-update", (_event, patch) => securityManager?.updateSettings(patch));
ipcMain.handle("security-set-password", (_event, password) => securityManager?.setUnattendedPassword(password));
ipcMain.handle("security-clear-password", () => securityManager?.clearUnattendedPassword());
ipcMain.handle("security-lock-windows", () => {
  securityManager?.lockWindowsWorkstation();
  return true;
});

ipcMain.handle("security-evaluate-incoming", (_event, { fromId, fromName, pin, manualApprovalRequested, tempPinEnabled, tempPin }) => {
  if (!securityManager) return { action: "prompt" };
  const cfg = securityManager.getPublicSettings();

  // 1. Whitelist restriction
  if (!securityManager.isPeerAllowedByWhitelist(fromId, fromName)) {
    return {
      action: "reject",
      reason: "Este equipo solo permite conexiones de equipos autorizados en su lista de seguridad.",
    };
  }

  // 2. Rate limit protection against brute force
  const rl = securityManager.checkRateLimit(fromId);
  if (rl.blocked) {
    return {
      action: "reject",
      reason: `Demasiados intentos fallidos. Espera ${rl.remainingSec} segundos.`,
    };
  }

  // 3. Check if caller supplied a secret (temporary PIN or unattended password)
  const supplied = String(pin || "").trim();
  const hasUnattended = Boolean(cfg.unattendedEnabled && cfg.hasUnattendedPassword);
  const isWindowVisible = Boolean(mainWindow && mainWindow.isVisible() && !mainWindow.isMinimized());
  const interactiveAllowed =
    cfg.interactiveAccess === "always" || (cfg.interactiveAccess === "visible-only" && isWindowVisible);

  // Temporary PIN is only accepted when interactive access is allowed; unattended password ALWAYS works
  const tempPinAllowedNow = Boolean(tempPinEnabled) && interactiveAllowed;

  if (supplied && !manualApprovalRequested) {
    const matchesTemp = tempPinAllowedNow && supplied === String(tempPin || "");
    const matchesUnattended = securityManager.verifyUnattendedPassword(supplied);
    if (matchesTemp || matchesUnattended) {
      securityManager.clearFailedAuth(fromId);
      return {
        action: "accept",
        via: matchesUnattended ? "contraseña" : "PIN",
      };
    }

    securityManager.recordFailedAuth(fromId);
    return {
      action: "pin-invalid",
      reason: "PIN_INVALID",
    };
  }

  // 4. Interactive access policy when no valid credential was supplied
  if (!manualApprovalRequested && (tempPinAllowedNow || hasUnattended)) {
    return {
      action: "pin-required",
      canAskApproval: interactiveAllowed,
      hasUnattended,
      hasTempPin: tempPinAllowedNow,
    };
  }

  if (cfg.interactiveAccess === "never") {
    return {
      action: "reject",
      reason: "Este equipo tiene desactivadas las solicitudes de conexión interactivas.",
    };
  }

  if (cfg.interactiveAccess === "visible-only" && !isWindowVisible) {
    return {
      action: "reject",
      reason: "Este equipo solo acepta conexiones cuando la ventana de Costamed Remote está visible.",
    };
  }

  return { action: "prompt" };
});

// Profile / Privacy & Weekly ID IPC
ipcMain.handle("profile-get", () => profileManager?.getPublicProfile());
ipcMain.handle("profile-update", (_event, patch) => profileManager?.updateProfile(patch));
ipcMain.handle("profile-pick-avatar", () => profileManager?.pickCustomAvatar(mainWindow));
ipcMain.handle("weekly-id-get", () => profileManager?.getWeeklyIdState());
ipcMain.handle("weekly-id-save", (_event, { id, forceReset }) => profileManager?.saveWeeklyId(id, Boolean(forceReset)));

// Update Center IPC
ipcMain.handle("updater-get-state", () => updateManager?.getState());
ipcMain.handle("updater-check", () => updateManager?.checkForUpdates(true));
ipcMain.handle("updater-download", () => updateManager?.downloadUpdate());
ipcMain.handle("updater-install-now", () => updateManager?.quitAndInstallNow());
ipcMain.handle("updater-set-mode", (_event, mode) => updateManager?.setMode(mode));
ipcMain.handle("updater-open-releases", () => updateManager?.openReleasesPage());

// Ultra-low-latency fire-and-forget input channel (enforces host security permissions in Main process)
ipcMain.on("inject-input", (_event, payload) => {
  if (securityManager) {
    const cfg = securityManager.getPublicSettings();
    if (!cfg.allowInputControl) return;
    if (!cfg.allowSystemShortcuts && payload) {
      if (payload.t === "combo") return;
      if ((payload.t === "kd" || payload.t === "ku") && (payload.vk === 0x5b || payload.vk === 0x5c)) return;
    }
  }
  inputController.handleEvent(payload, selectedCaptureDisplayId);
});
