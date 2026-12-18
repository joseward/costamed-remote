const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeImage,
  screen,
  session,
  shell,
  clipboard,
} = require("electron");
const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { InputController } = require("./inputController");
const { UpdateManager } = require("./updateManager");
const { SecurityManager } = require("./securityManager");
const { ProfileManager } = require("./profileManager");
const { HistoryManager } = require("./historyManager");
const { HostOverlayManager } = require("./hostOverlayManager");

let mainWindow = null;
let tray = null;
let isQuitting = false;
let currentSessionId = "";

const inputController = new InputController();
const hostOverlay = new HostOverlayManager();
let updateManager = null;
let securityManager = null;
let profileManager = null;
let historyManager = null;

let selectedCaptureSourceId = null;
let selectedCaptureDisplayId = null;
let audioLoopbackEnabled = true;
let viewerHookRequested = false;

// Active file write streams keyed by transferId
const activeIncomingFiles = new Map();
// Strict allowlist of file paths explicitly chosen by the user to send over P2P
const allowedSendFilePaths = new Set();
const MAX_TRANSFER_FILE_BYTES = 500 * 1024 * 1024; // 500 MB safety cap
const EXECUTABLE_EXTENSIONS = new Set([".exe", ".msi", ".bat", ".cmd", ".ps1", ".vbs", ".js", ".scr", ".com", ".pif"]);

function hardenWindowNavigation(win) {
  if (!win || win.isDestroyed()) return;
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (!String(url || "").startsWith("file://")) {
      event.preventDefault();
    }
  });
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

function getDownloadsDir() {
  const dir = path.join(app.getPath("downloads"), "Costamed Remote");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getRecordingsDir() {
  const dir = path.join(app.getPath("videos"), "Costamed Remote");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getUniqueFilePath(dir, rawName) {
  const safeBase = path.basename(String(rawName || "archivo")).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_") || "archivo";
  const ext = path.extname(safeBase);
  const stem = path.basename(safeBase, ext);
  let candidate = path.join(dir, safeBase);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${stem} (${counter})${ext}`);
    counter += 1;
  }
  return candidate;
}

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

function checkIsAdmin() {
  return new Promise((resolve) => {
    if (process.platform !== "win32") return resolve(false);
    execFile("net", ["session"], { windowsHide: true }, (err) => {
      resolve(!err);
    });
  });
}

function checkElevatedTaskInstalled() {
  return new Promise((resolve) => {
    if (process.platform !== "win32") return resolve(false);
    execFile("schtasks", ["/Query", "/TN", "CostamedRemoteElevated"], { windowsHide: true }, (err) => {
      resolve(!err);
    });
  });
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
    width: 1020,
    height: 680,
    minWidth: 840,
    minHeight: 560,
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
  hardenWindowNavigation(mainWindow);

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
  historyManager = new HistoryManager();

  inputController.onHookKey = (evt) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("hook-key", evt);
    }
  };
  inputController.onLockEscaped = () => {
    hostOverlay.updateHudLockState(false);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("host-lock-escaped");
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
      isQuitting = true;
      updateManager?.stopScheduler();
      hostOverlay.closeAll();
      inputController.setLocalInputLock(false);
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
  hostOverlay.closeAll();
  inputController.setLocalInputLock(false);
  inputController.stop();
  for (const st of activeIncomingFiles.values()) {
    try { st.stream.end(); } catch {}
  }
  activeIncomingFiles.clear();
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
    tray = null;
  }
});

// ---------- Core IPC Handlers ----------
ipcMain.handle("get-system-info", async () => {
  const userInfo = os.userInfo();
  const [isAdmin, elevatedServiceInstalled] = await Promise.all([checkIsAdmin(), checkElevatedTaskInstalled()]);
  return {
    hostname: os.hostname(),
    username: userInfo.username || "Usuario",
    platform: os.platform(),
    release: os.release(),
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    autoStart: getAutoStartEnabled(),
    isAdmin,
    elevatedServiceInstalled,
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

ipcMain.handle("clipboard-read-text", () => {
  try {
    return clipboard.readText() || "";
  } catch {
    return "";
  }
});

ipcMain.handle("clipboard-write-text", (_event, text) => {
  try {
    if (typeof text === "string") {
      clipboard.writeText(text);
    }
    return true;
  } catch {
    return false;
  }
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

// ---------- Host Floating HUD & Whiteboard IPC ----------
ipcMain.handle("host-hud-show", (_event, payload) => {
  hostOverlay.showHud(payload || {});
  return true;
});

ipcMain.handle("host-hud-chat-incoming", (_event, msg) => {
  hostOverlay.sendHudChatMessage(msg);
  return true;
});

ipcMain.handle("host-hud-close", () => {
  inputController.setLocalInputLock(false);
  hostOverlay.closeAll();
  return true;
});

ipcMain.handle("host-set-local-lock", (_event, locked) => {
  if (securityManager && !securityManager.getEffectivePermissions().allowBlockLocalInput) {
    return false;
  }
  const next = Boolean(locked);
  inputController.setLocalInputLock(next);
  hostOverlay.updateHudLockState(next);
  return next;
});

ipcMain.on("host-whiteboard-cmd", (_event, cmd) => {
  if (securityManager && !securityManager.getEffectivePermissions().allowWhiteboard) return;
  hostOverlay.handleWhiteboardCommand(cmd, selectedCaptureDisplayId);
});

ipcMain.on("hud-toggle-chat", (_event, expanded) => {
  hostOverlay.setHudChatExpanded(Boolean(expanded));
});

ipcMain.on("hud-send-chat", (_event, text) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("host-hud-chat-outgoing", String(text || ""));
  }
});

ipcMain.on("hud-disconnect", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("host-hud-disconnect");
  }
});

ipcMain.on("hud-open-main", () => {
  showAndFocusWindow();
});

// ---------- History & Favorites IPC ----------
ipcMain.handle("history-list", () => historyManager?.list() || []);
ipcMain.handle("history-record", (_event, entry) => historyManager?.recordConnection(entry) || []);
ipcMain.handle("history-toggle-fav", (_event, id) => historyManager?.toggleFavorite(id) || []);
ipcMain.handle("history-set-alias", (_event, { id, alias }) => historyManager?.setAlias(id, alias) || []);
ipcMain.handle("history-remove", (_event, id) => historyManager?.remove(id) || []);

// ---------- File Transfer & Local Recording IPC ----------
ipcMain.handle("files-pick-to-send", async () => {
  const res = await dialog.showOpenDialog(mainWindow || undefined, {
    title: "Seleccionar archivos para enviar",
    properties: ["openFile", "multiSelections"],
  });
  if (res.canceled || !res.filePaths.length) return [];
  return res.filePaths
    .map((fp) => {
      try {
        const resolved = path.resolve(fp);
        const st = fs.statSync(resolved);
        if (!st.isFile() || st.size > MAX_TRANSFER_FILE_BYTES) return null;
        allowedSendFilePaths.add(resolved);
        return { name: path.basename(resolved), size: st.size, path: resolved };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
});

ipcMain.handle("files-register-drop", (_event, paths) => {
  if (!Array.isArray(paths)) return [];
  return paths
    .slice(0, 20)
    .map((fp) => {
      try {
        const resolved = path.resolve(String(fp || ""));
        const st = fs.statSync(resolved);
        if (!st.isFile() || st.size > MAX_TRANSFER_FILE_BYTES) return null;
        allowedSendFilePaths.add(resolved);
        return { name: path.basename(resolved), size: st.size, path: resolved };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
});

ipcMain.handle("files-read-chunk", async (_event, { filePath, offset, length }) => {
  const resolved = path.resolve(String(filePath || ""));
  if (!allowedSendFilePaths.has(resolved)) {
    throw new Error("Acceso denegado: archivo no autorizado para transferencia.");
  }
  const safeOffset = Math.max(0, Number(offset) || 0);
  const safeLength = Math.max(1, Math.min(256 * 1024, Number(length) || 32768));
  const fd = fs.openSync(resolved, "r");
  try {
    const buf = Buffer.alloc(safeLength);
    const bytesRead = fs.readSync(fd, buf, 0, safeLength, safeOffset);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
});

ipcMain.handle("files-begin-receive", (_event, { transferId, fileName, totalSize }) => {
  if (Number(totalSize) > MAX_TRANSFER_FILE_BYTES) {
    throw new Error("El archivo excede el límite de seguridad de 500 MB.");
  }
  const dir = getDownloadsDir();
  const destPath = getUniqueFilePath(dir, fileName);
  const ext = path.extname(destPath).toLowerCase();
  const isExecutable = EXECUTABLE_EXTENSIONS.has(ext);
  const stream = fs.createWriteStream(destPath);
  activeIncomingFiles.set(transferId, {
    stream,
    destPath,
    fileName: path.basename(destPath),
    totalSize,
    written: 0,
    isExecutable,
  });
  return { destPath, fileName: path.basename(destPath), isExecutable };
});

ipcMain.handle("files-write-chunk", (_event, { transferId, data }) => {
  const entry = activeIncomingFiles.get(transferId);
  if (!entry) return false;
  const buf = Buffer.from(data);
  entry.written += buf.byteLength;
  if (entry.written > MAX_TRANSFER_FILE_BYTES) {
    try { entry.stream.end(); } catch {}
    try { fs.unlinkSync(entry.destPath); } catch {}
    activeIncomingFiles.delete(transferId);
    return false;
  }
  entry.stream.write(buf);
  return true;
});

ipcMain.handle("files-finish-receive", (_event, { transferId, aborted }) => {
  const entry = activeIncomingFiles.get(transferId);
  if (!entry) return null;
  activeIncomingFiles.delete(transferId);
  return new Promise((resolve) => {
    entry.stream.end(() => {
      if (aborted) {
        try { fs.unlinkSync(entry.destPath); } catch {}
        resolve(null);
      } else {
        securityManager?.recordAuditEvent("file_received", {
          summary: `Archivo recibido: ${entry.fileName}${entry.isExecutable ? " [EJECUTABLE]" : ""}`,
        });
        resolve({ destPath: entry.destPath, fileName: entry.fileName, isExecutable: entry.isExecutable });
      }
    });
  });
});

ipcMain.handle("files-open-folder", (_event, kind) => {
  const dir = kind === "recordings" ? getRecordingsDir() : getDownloadsDir();
  shell.openPath(dir);
  return dir;
});

ipcMain.handle("recording-save", async (_event, { data, peerName }) => {
  const dir = getRecordingsDir();
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const safePeer = String(peerName || "sesion").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 24);
  const fileName = `Costamed-${safePeer}-${stamp}.webm`;
  const destPath = path.join(dir, fileName);
  fs.writeFileSync(destPath, Buffer.from(data));
  return { destPath, fileName, dir };
});

// ---------- Elevation / UAC Service IPC ----------
ipcMain.handle("elevation-restart-as-admin", () => {
  if (process.platform !== "win32") return false;
  const exe = process.execPath;
  const args = app.isPackaged ? "" : ` "${path.join(__dirname, "..", "..")}"`;
  const psCmd = args
    ? `Start-Process -FilePath '${exe.replace(/'/g, "''")}' -ArgumentList '${args.trim().replace(/'/g, "''")}' -Verb RunAs`
    : `Start-Process -FilePath '${exe.replace(/'/g, "''")}' -Verb RunAs`;

  execFile("powershell.exe", ["-NoProfile", "-Command", psCmd], { windowsHide: true }, (err) => {
    if (!err) {
      isQuitting = true;
      app.quit();
    }
  });
  return true;
});

ipcMain.handle("elevation-toggle-service", async (_event, install) => {
  if (process.platform !== "win32") return { ok: false, installed: false };
  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, "scripts", "install-elevated-service.ps1")
    : path.join(__dirname, "..", "..", "scripts", "install-elevated-service.ps1");

  const action = install ? "install" : "uninstall";
  const argList = `-ExecutionPolicy Bypass -File "${scriptPath}" -Action ${action} -ExePath "${process.execPath}"`;
  const psCmd = `Start-Process powershell.exe -ArgumentList '${argList.replace(/'/g, "''")}' -Verb RunAs -Wait`;

  return new Promise((resolve) => {
    execFile("powershell.exe", ["-NoProfile", "-Command", psCmd], { windowsHide: true }, async (err) => {
      const installed = await checkElevatedTaskInstalled();
      resolve({ ok: !err, installed });
    });
  });
});

// ---------- Security Settings, Permission Profiles & Audit Log IPC ----------
ipcMain.handle("security-get", () => securityManager?.getPublicSettings());
ipcMain.handle("security-update", (_event, patch) => securityManager?.updateSettings(patch));
ipcMain.handle("security-profile-update", (_event, { profileId, patch }) =>
  securityManager?.updateProfile(profileId, patch)
);
ipcMain.handle("security-profile-create", (_event, name) => securityManager?.createCustomProfile(name));
ipcMain.handle("security-profile-delete", (_event, profileId) => securityManager?.deleteCustomProfile(profileId));
ipcMain.handle("security-profile-set-password", (_event, { profileId, password }) =>
  securityManager?.setProfilePassword(profileId, password)
);
ipcMain.handle("security-profile-clear-password", (_event, profileId) =>
  securityManager?.clearProfilePassword(profileId)
);
ipcMain.handle("security-set-active-profile", (_event, profileId) => {
  securityManager?.setActiveSessionProfile(profileId || null);
  return securityManager?.getEffectivePermissions();
});
ipcMain.handle("security-audit-get", (_event, limit) => securityManager?.getAuditLog(limit) || []);
ipcMain.handle("security-audit-clear", () => securityManager?.clearAuditLog() || []);
ipcMain.handle("security-audit-log", (_event, { type, peerId, peerName, summary }) =>
  securityManager?.recordAuditEvent(type, { peerId, peerName, summary })
);
ipcMain.handle("security-lock-windows", () => {
  securityManager?.lockWindowsWorkstation();
  return true;
});

ipcMain.handle("security-evaluate-incoming", (_event, { fromId, fromName, pin, manualApprovalRequested, tempPinEnabled, tempPin }) => {
  if (!securityManager) return { action: "prompt" };
  const cfg = securityManager.getPublicSettings();

  if (!securityManager.isPeerAllowedByWhitelist(fromId, fromName)) {
    securityManager.recordAuditEvent("rejected", {
      peerId: fromId,
      peerName: fromName,
      summary: "Bloqueado por lista blanca de equipos",
    });
    return {
      action: "reject",
      reason: "Este equipo solo permite conexiones de equipos autorizados en su lista de seguridad.",
    };
  }

  const rl = securityManager.checkRateLimit(fromId);
  if (rl.blocked) {
    securityManager.recordAuditEvent("rejected", {
      peerId: fromId,
      peerName: fromName,
      summary: `Bloqueado por fuerza bruta (${rl.remainingSec}s)`,
    });
    return {
      action: "reject",
      reason: `Demasiados intentos fallidos. Espera ${rl.remainingSec} segundos.`,
    };
  }

  const supplied = String(pin || "").trim();
  const hasAnyUnattended = securityManager.hasAnyUnattendedProfile();
  const isWindowVisible = Boolean(mainWindow && mainWindow.isVisible() && !mainWindow.isMinimized());
  const interactiveAllowed =
    cfg.interactiveAccess === "always" || (cfg.interactiveAccess === "visible-only" && isWindowVisible);

  const tempPinAllowedNow = Boolean(tempPinEnabled) && interactiveAllowed;

  if (supplied && !manualApprovalRequested) {
    // 1. Check permanent numeric passwords across enabled permission profiles
    const matchedProfile = securityManager.findProfileMatchingPassword(supplied);
    if (matchedProfile) {
      securityManager.clearFailedAuth(fromId);
      securityManager.recordAuditEvent("accepted", {
        peerId: fromId,
        peerName: fromName,
        summary: `Acceso permanente concedido (Perfil: ${matchedProfile.name})`,
      });
      return {
        action: "accept",
        via: `Perfil ${matchedProfile.name}`,
        profileId: matchedProfile.id,
        profileName: matchedProfile.name,
        permissions: { ...matchedProfile.permissions },
      };
    }

    // 2. Check temporary 6-digit session PIN (uses Default profile)
    if (tempPinAllowedNow && supplied === String(tempPin || "")) {
      securityManager.clearFailedAuth(fromId);
      const defProf = securityManager.getProfileById("default");
      securityManager.recordAuditEvent("accepted", {
        peerId: fromId,
        peerName: fromName,
        summary: "Acceso automático concedido por PIN temporal",
      });
      return {
        action: "accept",
        via: "PIN",
        profileId: "default",
        profileName: defProf.name,
        permissions: { ...defProf.permissions },
      };
    }

    securityManager.recordFailedAuth(fromId);
    securityManager.recordAuditEvent("auth_failed", {
      peerId: fromId,
      peerName: fromName,
      summary: "PIN o contraseña numérica incorrectos",
    });
    return {
      action: "pin-invalid",
      reason: "PIN_INVALID",
    };
  }

  if (!manualApprovalRequested && (tempPinAllowedNow || hasAnyUnattended)) {
    return {
      action: "pin-required",
      canAskApproval: interactiveAllowed,
      hasUnattended: hasAnyUnattended,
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

// ---------- Profile / Privacy & Weekly ID IPC ----------
ipcMain.handle("profile-get", () => profileManager?.getPublicProfile());
ipcMain.handle("profile-update", (_event, patch) => profileManager?.updateProfile(patch));
ipcMain.handle("profile-pick-avatar", () => profileManager?.pickCustomAvatar(mainWindow));
ipcMain.handle("weekly-id-get", () => profileManager?.getWeeklyIdState());
ipcMain.handle("weekly-id-save", (_event, { id, forceReset }) => profileManager?.saveWeeklyId(id, Boolean(forceReset)));

// ---------- Update Center IPC ----------
ipcMain.handle("updater-get-state", () => updateManager?.getState());
ipcMain.handle("updater-check", () => updateManager?.checkForUpdates(true));
ipcMain.handle("updater-download", () => updateManager?.downloadUpdate());
ipcMain.handle("updater-install-now", () => updateManager?.quitAndInstallNow());
ipcMain.handle("updater-set-mode", (_event, mode) => updateManager?.setMode(mode));
ipcMain.handle("updater-open-releases", () => updateManager?.openReleasesPage());

// Ultra-low-latency fire-and-forget input channel (enforces active session profile permissions in Main process)
ipcMain.on("inject-input", (_event, payload) => {
  if (securityManager) {
    const perms = securityManager.getEffectivePermissions();
    if (!perms.allowInputControl) return;
    if (!perms.allowSystemShortcuts && payload) {
      if (payload.t === "combo") return;
      if ((payload.t === "kd" || payload.t === "ku") && (payload.vk === 0x5b || payload.vk === 0x5c)) return;
    }
  }
  inputController.handleEvent(payload, selectedCaptureDisplayId);
});
