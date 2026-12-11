const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const { app, screen } = require("electron");

class InputController {
  constructor() {
    this.proc = null;
    this.ready = false;
    this.stopping = false;
    this.stdoutBuffer = "";
    this.onHookKey = null;
    this.onLockEscaped = null;
    this.helperPath = app.isPackaged
      ? path.join(process.resourcesPath, "native", "InputHelper.exe")
      : path.join(__dirname, "..", "..", "native", "InputHelper.exe");
  }

  start() {
    if (this.stopping) return false;
    if (this.proc && !this.proc.killed) return true;
    if (!fs.existsSync(this.helperPath)) {
      console.error("[InputController] No se encontró InputHelper.exe en:", this.helperPath);
      return false;
    }

    this.proc = spawn(this.helperPath, [], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    // Prevent uncaught async EPIPE errors if helper exits while app is closing or restarting
    this.proc.stdin.on("error", () => {});
    this.proc.on("error", () => {});

    this.proc.stdout.on("data", (chunk) => {
      this.stdoutBuffer += chunk.toString("utf8");
      const lines = this.stdoutBuffer.split(/\r?\n/);
      this.stdoutBuffer = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        if (line === "READY") {
          this.ready = true;
          continue;
        }
        if (line === "LOCK_ESCAPED") {
          this.onLockEscaped?.();
          continue;
        }
        if (line.startsWith("HK ")) {
          const parts = line.split(" ");
          if (parts.length >= 4 && this.onHookKey) {
            const isDown = parts[1] === "D";
            const vk = Number(parts[2]) || 0;
            const ext = parts[3] === "1" ? 1 : 0;
            if (vk > 0) {
              this.onHookKey({ t: isDown ? "kd" : "ku", vk, ext });
            }
          }
        }
      }
    });

    this.proc.stderr.on("data", (chunk) => {
      console.error("[InputHelper stderr]", chunk.toString("utf8"));
    });

    this.proc.on("exit", () => {
      this.ready = false;
      this.proc = null;
    });

    return true;
  }

  setKeyboardHook(enabled) {
    this.sendRaw(enabled ? "HOOK_ON" : "HOOK_OFF");
  }

  setLocalInputLock(enabled) {
    this.sendRaw(enabled ? "LOCK_ON" : "LOCK_OFF");
  }

  sendCtrlAltDel() {
    this.sendRaw("SAS");
  }

  sendRaw(cmd) {
    if (this.stopping) return;
    if (!this.proc || this.proc.killed) {
      if (!this.start()) return;
    }
    if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed || !this.proc.stdin.writable) {
      return;
    }
    try {
      this.proc.stdin.write(cmd + "\n");
    } catch {
      // Ignore write error if helper just exited
    }
  }

  getDisplayById(displayId) {
    const displays = screen.getAllDisplays();
    if (displayId) {
      const match = displays.find((d) => String(d.id) === String(displayId));
      if (match) return match;
    }
    return screen.getPrimaryDisplay();
  }

  mapNormalizedToPhysical(nx, ny, displayId) {
    const clampedX = Math.max(0, Math.min(1, Number(nx) || 0));
    const clampedY = Math.max(0, Math.min(1, Number(ny) || 0));
    const display = this.getDisplayById(displayId);

    const dipX = Math.round(display.bounds.x + clampedX * (display.bounds.width - 1));
    const dipY = Math.round(display.bounds.y + clampedY * (display.bounds.height - 1));

    const physical = screen.dipToScreenPoint({ x: dipX, y: dipY });
    return { px: Math.round(physical.x), py: Math.round(physical.y) };
  }

  handleEvent(evt, activeDisplayId) {
    if (!evt || typeof evt !== "object") return;

    switch (evt.t) {
      case "mm": {
        const { px, py } = this.mapNormalizedToPhysical(evt.x, evt.y, activeDisplayId);
        this.sendRaw(`M ${px} ${py}`);
        break;
      }
      case "md": {
        if (typeof evt.x === "number" && typeof evt.y === "number") {
          const { px, py } = this.mapNormalizedToPhysical(evt.x, evt.y, activeDisplayId);
          this.sendRaw(`M ${px} ${py}`);
        }
        this.sendRaw(`MD ${Number(evt.b) || 0}`);
        break;
      }
      case "mu": {
        if (typeof evt.x === "number" && typeof evt.y === "number") {
          const { px, py } = this.mapNormalizedToPhysical(evt.x, evt.y, activeDisplayId);
          this.sendRaw(`M ${px} ${py}`);
        }
        this.sendRaw(`MU ${Number(evt.b) || 0}`);
        break;
      }
      case "mw": {
        const dy = Math.round(Number(evt.dy) || 0);
        const dx = Math.round(Number(evt.dx) || 0);
        if (dy !== 0 || dx !== 0) {
          this.sendRaw(`MW ${dy} ${dx}`);
        }
        break;
      }
      case "kd": {
        const vk = Number(evt.vk) || 0;
        const ext = evt.ext ? 1 : 0;
        if (vk > 0) this.sendRaw(`KD ${vk} ${ext}`);
        break;
      }
      case "ku": {
        const vk = Number(evt.vk) || 0;
        const ext = evt.ext ? 1 : 0;
        if (vk > 0) this.sendRaw(`KU ${vk} ${ext}`);
        break;
      }
      case "ch": {
        const code = Number(evt.c) || 0;
        if (code > 0 && code <= 0xffff) {
          this.sendRaw(`CH ${code}`);
        }
        break;
      }
      case "combo": {
        this.executeCombo(evt.name);
        break;
      }
      default:
        break;
    }
  }

  executeCombo(name) {
    if (name === "ctrl-alt-del") {
      this.sendCtrlAltDel();
      return;
    }
    // Common Windows shortcuts
    const combos = {
      "alt-tab": [
        ["KD", 0x12, 0], // Alt
        ["KD", 0x09, 0], // Tab
        ["KU", 0x09, 0],
        ["KU", 0x12, 0],
      ],
      win: [
        ["KD", 0x5b, 1], // LWin
        ["KU", 0x5b, 1],
      ],
      "win-d": [
        ["KD", 0x5b, 1],
        ["KD", 0x44, 0], // D
        ["KU", 0x44, 0],
        ["KU", 0x5b, 1],
      ],
      esc: [
        ["KD", 0x1b, 0],
        ["KU", 0x1b, 0],
      ],
      "ctrl-shift-esc": [
        ["KD", 0x11, 0], // Ctrl
        ["KD", 0x10, 0], // Shift
        ["KD", 0x1b, 0], // Esc
        ["KU", 0x1b, 0],
        ["KU", 0x10, 0],
        ["KU", 0x11, 0],
      ],
    };

    const seq = combos[name];
    if (!seq) return;
    for (const [op, vk, ext] of seq) {
      this.sendRaw(`${op} ${vk} ${ext}`);
    }
  }

  stop() {
    this.stopping = true;
    if (this.proc && !this.proc.killed) {
      try {
        if (this.proc.stdin && !this.proc.stdin.destroyed && this.proc.stdin.writable) {
          this.proc.stdin.write("EXIT\n");
          this.proc.stdin.end();
        }
        this.proc.kill();
      } catch {
        // ignore
      }
    }
    this.proc = null;
    this.ready = false;
  }
}

module.exports = { InputController };
