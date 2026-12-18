const { BrowserWindow, screen } = require("electron");
const path = require("path");

class HostOverlayManager {
  constructor() {
    this.hudWindow = null;
    this.whiteboardWindow = null;
    this.hudExpanded = false;
  }

  showHud({ peerName, peerId, inputLocked = false }) {
    const primary = screen.getPrimaryDisplay();
    const width = 410;
    const height = 44;
    const x = Math.round(primary.workArea.x + (primary.workArea.width - width) / 2);
    const y = primary.workArea.y + 8;

    if (this.hudWindow && !this.hudWindow.isDestroyed()) {
      this.hudWindow.webContents.send("hud-init", { peerName, peerId, inputLocked });
      this.hudWindow.showInactive();
      return;
    }

    this.hudExpanded = false;
    this.hudWindow = new BrowserWindow({
      width,
      height,
      x,
      y,
      frame: false,
      transparent: true,
      resizable: false,
      movable: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "..", "preload", "hudPreload.js"),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.hudWindow.setAlwaysOnTop(true, "screen-saver");
    this.hudWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    this.hudWindow.webContents.on("will-navigate", (e, url) => {
      if (!String(url || "").startsWith("file://")) e.preventDefault();
    });
    this.hudWindow.loadFile(path.join(__dirname, "..", "renderer", "host-hud.html"));

    this.hudWindow.once("ready-to-show", () => {
      if (this.hudWindow && !this.hudWindow.isDestroyed()) {
        this.hudWindow.webContents.send("hud-init", { peerName, peerId, inputLocked });
        this.hudWindow.showInactive();
      }
    });

    this.hudWindow.on("closed", () => {
      this.hudWindow = null;
    });
  }

  setHudChatExpanded(expanded) {
    if (!this.hudWindow || this.hudWindow.isDestroyed()) return;
    this.hudExpanded = Boolean(expanded);
    const [w] = this.hudWindow.getSize();
    this.hudWindow.setSize(w, this.hudExpanded ? 340 : 44, true);
    if (this.hudExpanded) {
      this.hudWindow.focus();
    }
  }

  sendHudChatMessage(msg) {
    if (this.hudWindow && !this.hudWindow.isDestroyed()) {
      this.hudWindow.webContents.send("hud-chat-incoming", msg);
    }
  }

  updateHudLockState(locked) {
    if (this.hudWindow && !this.hudWindow.isDestroyed()) {
      this.hudWindow.webContents.send("hud-lock-state", Boolean(locked));
    }
  }

  closeHud() {
    if (this.hudWindow && !this.hudWindow.isDestroyed()) {
      this.hudWindow.destroy();
    }
    this.hudWindow = null;
    this.hudExpanded = false;
  }

  ensureWhiteboardWindow(displayId) {
    const displays = screen.getAllDisplays();
    const targetDisplay =
      (displayId && displays.find((d) => String(d.id) === String(displayId))) || screen.getPrimaryDisplay();
    const { x, y, width, height } = targetDisplay.bounds;

    if (this.whiteboardWindow && !this.whiteboardWindow.isDestroyed()) {
      this.whiteboardWindow.setBounds({ x, y, width, height });
      return;
    }

    this.whiteboardWindow = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      focusable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      hasShadow: false,
      enableLargerThanScreen: true,
      webPreferences: {
        preload: path.join(__dirname, "..", "preload", "hudPreload.js"),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.whiteboardWindow.setIgnoreMouseEvents(true, { forward: true });
    this.whiteboardWindow.setAlwaysOnTop(true, "screen-saver");
    this.whiteboardWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    this.whiteboardWindow.webContents.on("will-navigate", (e, url) => {
      if (!String(url || "").startsWith("file://")) e.preventDefault();
    });
    this.whiteboardWindow.loadFile(path.join(__dirname, "..", "renderer", "host-whiteboard.html"));

    this.whiteboardWindow.on("closed", () => {
      this.whiteboardWindow = null;
    });
  }

  handleWhiteboardCommand(cmd, displayId) {
    if (cmd.op === "close") {
      this.closeWhiteboard();
      return;
    }
    if (!this.whiteboardWindow || this.whiteboardWindow.isDestroyed()) {
      if (cmd.op === "clear") return;
      this.ensureWhiteboardWindow(displayId);
      this.whiteboardWindow.once("ready-to-show", () => {
        if (this.whiteboardWindow && !this.whiteboardWindow.isDestroyed()) {
          this.whiteboardWindow.showInactive();
          this.whiteboardWindow.webContents.send("wb-cmd", cmd);
        }
      });
      return;
    }
    if (!this.whiteboardWindow.isVisible()) {
      this.whiteboardWindow.showInactive();
    }
    this.whiteboardWindow.webContents.send("wb-cmd", cmd);
  }

  closeWhiteboard() {
    if (this.whiteboardWindow && !this.whiteboardWindow.isDestroyed()) {
      this.whiteboardWindow.destroy();
    }
    this.whiteboardWindow = null;
  }

  closeAll() {
    this.closeHud();
    this.closeWhiteboard();
  }
}

module.exports = { HostOverlayManager };
