const { app } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const DEFAULT_SETTINGS = {
  // Acceso interactivo: 'always' | 'visible-only' | 'never'
  interactiveAccess: "always",

  // Acceso no vigilado (contraseña fija opcional)
  unattendedEnabled: false,
  unattendedPasswordHash: "",

  // Permisos de sesión entrante
  allowInputControl: true,
  allowSystemShortcuts: true,
  allowClipboardSync: true,
  allowFileTransfer: true,
  allowBlockLocalInput: true,
  allowWhiteboard: true,
  lockWindowsOnDisconnect: false,
  regenerateIdOnDisconnect: false,

  // Restricción de acceso (lista blanca por nombre de equipo / comodines / ID)
  whitelistEnabled: false,
  whitelistEntries: [],

  // Desconexión automática por inactividad
  idleDisconnectEnabled: false,
  idleDisconnectMinutes: 10,
};

function hashSecret(password, salt = null) {
  const usedSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(String(password), usedSalt, 150000, 32, "sha256").toString("hex");
  return `${usedSalt}$${hash}`;
}

function verifySecret(password, storedHash) {
  if (!storedHash || !password) return false;
  const parts = String(storedHash).split("$");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualHex = crypto.pbkdf2Sync(String(password), salt, 150000, 32, "sha256").toString("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(actualHex, "hex"), Buffer.from(expectedHex, "hex"));
  } catch {
    return false;
  }
}

function wildcardToRegex(pattern) {
  const escaped = String(pattern || "")
    .trim()
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`, "i");
}

class SecurityManager {
  constructor() {
    this.filePath = path.join(app.getPath("userData"), "security-settings.json");
    this.settings = this.load();
    this.failedAttempts = new Map(); // peerId -> { count, blockedUntil }
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          whitelistEntries: Array.isArray(parsed.whitelistEntries) ? parsed.whitelistEntries : [],
          idleDisconnectMinutes: Math.max(1, Math.min(240, Number(parsed.idleDisconnectMinutes) || 10)),
        };
      }
    } catch (err) {
      console.error("[Security] Error cargando ajustes:", err.message);
    }
    return { ...DEFAULT_SETTINGS };
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), "utf8");
    } catch (err) {
      console.error("[Security] Error guardando ajustes:", err.message);
    }
  }

  getPublicSettings() {
    return {
      interactiveAccess: this.settings.interactiveAccess,
      unattendedEnabled: this.settings.unattendedEnabled,
      hasUnattendedPassword: Boolean(this.settings.unattendedPasswordHash),
      allowInputControl: this.settings.allowInputControl,
      allowSystemShortcuts: this.settings.allowSystemShortcuts,
      allowClipboardSync: this.settings.allowClipboardSync,
      allowFileTransfer: this.settings.allowFileTransfer,
      allowBlockLocalInput: this.settings.allowBlockLocalInput,
      allowWhiteboard: this.settings.allowWhiteboard,
      lockWindowsOnDisconnect: this.settings.lockWindowsOnDisconnect,
      regenerateIdOnDisconnect: this.settings.regenerateIdOnDisconnect,
      whitelistEnabled: this.settings.whitelistEnabled,
      whitelistEntries: [...this.settings.whitelistEntries],
      idleDisconnectEnabled: this.settings.idleDisconnectEnabled,
      idleDisconnectMinutes: this.settings.idleDisconnectMinutes,
    };
  }

  updateSettings(patch = {}) {
    if (["always", "visible-only", "never"].includes(patch.interactiveAccess)) {
      this.settings.interactiveAccess = patch.interactiveAccess;
    }
    if (typeof patch.unattendedEnabled === "boolean") {
      // Only allow enabling unattended access if a password exists (or is being set)
      this.settings.unattendedEnabled = patch.unattendedEnabled && Boolean(this.settings.unattendedPasswordHash);
    }
    if (typeof patch.allowInputControl === "boolean") {
      this.settings.allowInputControl = patch.allowInputControl;
    }
    if (typeof patch.allowSystemShortcuts === "boolean") {
      this.settings.allowSystemShortcuts = patch.allowSystemShortcuts;
    }
    if (typeof patch.allowClipboardSync === "boolean") {
      this.settings.allowClipboardSync = patch.allowClipboardSync;
    }
    if (typeof patch.allowFileTransfer === "boolean") {
      this.settings.allowFileTransfer = patch.allowFileTransfer;
    }
    if (typeof patch.allowBlockLocalInput === "boolean") {
      this.settings.allowBlockLocalInput = patch.allowBlockLocalInput;
    }
    if (typeof patch.allowWhiteboard === "boolean") {
      this.settings.allowWhiteboard = patch.allowWhiteboard;
    }
    if (typeof patch.lockWindowsOnDisconnect === "boolean") {
      this.settings.lockWindowsOnDisconnect = patch.lockWindowsOnDisconnect;
    }
    if (typeof patch.regenerateIdOnDisconnect === "boolean") {
      this.settings.regenerateIdOnDisconnect = patch.regenerateIdOnDisconnect;
    }
    if (typeof patch.whitelistEnabled === "boolean") {
      this.settings.whitelistEnabled = patch.whitelistEnabled;
    }
    if (Array.isArray(patch.whitelistEntries)) {
      const cleaned = patch.whitelistEntries
        .map((e) => String(e || "").trim())
        .filter((e) => e.length > 0 && e.length <= 80);
      this.settings.whitelistEntries = Array.from(new Set(cleaned));
    }
    if (typeof patch.idleDisconnectEnabled === "boolean") {
      this.settings.idleDisconnectEnabled = patch.idleDisconnectEnabled;
    }
    if (patch.idleDisconnectMinutes != null) {
      const mins = Math.round(Number(patch.idleDisconnectMinutes));
      if (!Number.isNaN(mins)) {
        this.settings.idleDisconnectMinutes = Math.max(1, Math.min(240, mins));
      }
    }

    this.save();
    return this.getPublicSettings();
  }

  setUnattendedPassword(newPassword) {
    const clean = String(newPassword || "").trim();
    if (clean.length < 4) {
      throw new Error("La contraseña debe tener al menos 4 caracteres.");
    }
    this.settings.unattendedPasswordHash = hashSecret(clean);
    this.settings.unattendedEnabled = true;
    this.save();
    return this.getPublicSettings();
  }

  clearUnattendedPassword() {
    this.settings.unattendedPasswordHash = "";
    this.settings.unattendedEnabled = false;
    this.save();
    return this.getPublicSettings();
  }

  verifyUnattendedPassword(candidate) {
    if (!this.settings.unattendedEnabled || !this.settings.unattendedPasswordHash) {
      return false;
    }
    return verifySecret(candidate, this.settings.unattendedPasswordHash);
  }

  isPeerAllowedByWhitelist(fromId, fromName) {
    if (!this.settings.whitelistEnabled) return true;
    if (!this.settings.whitelistEntries.length) return false;

    const cleanId = String(fromId || "").replace(/\D/g, "");
    const cleanName = String(fromName || "").trim();
    const hostOnly = cleanName.split("(")[0].trim();

    return this.settings.whitelistEntries.some((entry) => {
      const entryDigits = entry.replace(/\D/g, "");
      if (entryDigits.length === 9 && entryDigits === cleanId) return true;
      const rx = wildcardToRegex(entry);
      return rx.test(cleanName) || rx.test(hostOnly) || rx.test(cleanId);
    });
  }

  checkRateLimit(peerId) {
    const key = String(peerId || "unknown");
    const rec = this.failedAttempts.get(key);
    if (!rec) return { blocked: false };
    if (rec.blockedUntil && Date.now() < rec.blockedUntil) {
      const remainingSec = Math.ceil((rec.blockedUntil - Date.now()) / 1000);
      return { blocked: true, remainingSec };
    }
    return { blocked: false };
  }

  recordFailedAuth(peerId) {
    const key = String(peerId || "unknown");
    const rec = this.failedAttempts.get(key) || { count: 0, blockedUntil: 0 };
    rec.count += 1;
    if (rec.count >= 5) {
      rec.blockedUntil = Date.now() + 60_000;
      rec.count = 0;
    }
    this.failedAttempts.set(key, rec);
  }

  clearFailedAuth(peerId) {
    this.failedAttempts.delete(String(peerId || "unknown"));
  }

  lockWindowsWorkstation() {
    if (process.platform !== "win32") return;
    execFile("rundll32.exe", ["user32.dll,LockWorkStation"], { windowsHide: true }, (err) => {
      if (err) console.error("[Security] No se pudo bloquear Windows:", err.message);
    });
  }
}

module.exports = { SecurityManager };
