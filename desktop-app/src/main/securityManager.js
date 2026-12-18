const { app } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

function createBuiltinProfiles() {
  return [
    {
      id: "default",
      name: "Predeterminado",
      builtin: true,
      enabled: true,
      unattendedEnabled: false,
      passwordHash: "",
      permissions: {
        allowInputControl: true,
        allowSystemShortcuts: true,
        allowClipboardSync: true,
        allowFileTransfer: true,
        allowWhiteboard: true,
        allowBlockLocalInput: true,
        lockWindowsOnDisconnect: false,
      },
    },
    {
      id: "screen-share",
      name: "Compartir pantalla",
      builtin: true,
      enabled: true,
      unattendedEnabled: false,
      passwordHash: "",
      permissions: {
        allowInputControl: false,
        allowSystemShortcuts: false,
        allowClipboardSync: false,
        allowFileTransfer: false,
        allowWhiteboard: true,
        allowBlockLocalInput: false,
        lockWindowsOnDisconnect: false,
      },
    },
    {
      id: "full-access",
      name: "Acceso total",
      builtin: true,
      enabled: true,
      unattendedEnabled: false,
      passwordHash: "",
      permissions: {
        allowInputControl: true,
        allowSystemShortcuts: true,
        allowClipboardSync: true,
        allowFileTransfer: true,
        allowWhiteboard: true,
        allowBlockLocalInput: true,
        lockWindowsOnDisconnect: false,
      },
    },
  ];
}

const DEFAULT_SETTINGS = {
  // Acceso interactivo: 'always' | 'visible-only' | 'never'
  interactiveAccess: "always",

  // Opciones globales de sesión
  rotatePinAfterSession: true,
  regenerateIdOnDisconnect: false,

  // Perfiles de permiso (cada perfil puede tener su propia contraseña numérica permanente)
  profiles: createBuiltinProfiles(),

  // Restricción de acceso (lista blanca por nombre de usuario / equipo / comodines / ID)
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

function normalizePermissions(raw, fallback) {
  const base = fallback || createBuiltinProfiles()[0].permissions;
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    allowInputControl: typeof src.allowInputControl === "boolean" ? src.allowInputControl : base.allowInputControl,
    allowSystemShortcuts:
      typeof src.allowSystemShortcuts === "boolean" ? src.allowSystemShortcuts : base.allowSystemShortcuts,
    allowClipboardSync:
      typeof src.allowClipboardSync === "boolean" ? src.allowClipboardSync : base.allowClipboardSync,
    allowFileTransfer: typeof src.allowFileTransfer === "boolean" ? src.allowFileTransfer : base.allowFileTransfer,
    allowWhiteboard: typeof src.allowWhiteboard === "boolean" ? src.allowWhiteboard : base.allowWhiteboard,
    allowBlockLocalInput:
      typeof src.allowBlockLocalInput === "boolean" ? src.allowBlockLocalInput : base.allowBlockLocalInput,
    lockWindowsOnDisconnect:
      typeof src.lockWindowsOnDisconnect === "boolean" ? src.lockWindowsOnDisconnect : base.lockWindowsOnDisconnect,
  };
}

class SecurityManager {
  constructor() {
    this.filePath = path.join(app.getPath("userData"), "security-settings.json");
    this.auditPath = path.join(app.getPath("userData"), "security-audit.json");
    this.settings = this.load();
    this.auditLog = this.loadAuditLog();
    this.failedAttempts = new Map(); // peerId -> { count, blockedUntil }
    this.activeSessionProfileId = null; // Profile applied to current live Host session
  }

  load() {
    const builtins = createBuiltinProfiles();
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
        let profiles;

        if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          // Ensure all 3 built-in profiles exist and normalize each profile
          const byId = new Map();
          for (const b of builtins) byId.set(b.id, b);
          const merged = [];

          for (const b of builtins) {
            const saved = parsed.profiles.find((p) => p && p.id === b.id);
            if (saved) {
              merged.push({
                id: b.id,
                name: b.name,
                builtin: true,
                enabled: saved.id === "default" ? true : saved.enabled !== false,
                unattendedEnabled: Boolean(saved.unattendedEnabled && saved.passwordHash),
                passwordHash: String(saved.passwordHash || ""),
                permissions: normalizePermissions(saved.permissions, b.permissions),
              });
            } else {
              merged.push(b);
            }
          }

          for (const p of parsed.profiles) {
            if (!p || !p.id || byId.has(p.id)) continue;
            merged.push({
              id: String(p.id).slice(0, 40),
              name: String(p.name || "Perfil personalizado").trim().slice(0, 40),
              builtin: false,
              enabled: p.enabled !== false,
              unattendedEnabled: Boolean(p.unattendedEnabled && p.passwordHash),
              passwordHash: String(p.passwordHash || ""),
              permissions: normalizePermissions(p.permissions, builtins[0].permissions),
            });
          }
          profiles = merged;
        } else {
          // Seamless migration from older flat security-settings.json
          profiles = builtins;
          const defProf = profiles.find((p) => p.id === "default");
          const fullProf = profiles.find((p) => p.id === "full-access");
          if (defProf) {
            defProf.permissions = normalizePermissions(parsed, defProf.permissions);
          }
          if (fullProf && parsed.unattendedPasswordHash) {
            fullProf.passwordHash = String(parsed.unattendedPasswordHash);
            fullProf.unattendedEnabled = Boolean(parsed.unattendedEnabled);
          }
        }

        return {
          ...DEFAULT_SETTINGS,
          interactiveAccess: ["always", "visible-only", "never"].includes(parsed.interactiveAccess)
            ? parsed.interactiveAccess
            : "always",
          rotatePinAfterSession: parsed.rotatePinAfterSession !== false,
          regenerateIdOnDisconnect: Boolean(parsed.regenerateIdOnDisconnect),
          profiles,
          whitelistEnabled: Boolean(parsed.whitelistEnabled),
          whitelistEntries: Array.isArray(parsed.whitelistEntries) ? parsed.whitelistEntries : [],
          idleDisconnectEnabled: Boolean(parsed.idleDisconnectEnabled),
          idleDisconnectMinutes: Math.max(1, Math.min(240, Number(parsed.idleDisconnectMinutes) || 10)),
        };
      }
    } catch (err) {
      console.error("[Security] Error cargando ajustes:", err.message);
    }
    return { ...DEFAULT_SETTINGS, profiles: builtins };
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), "utf8");
    } catch (err) {
      console.error("[Security] Error guardando ajustes:", err.message);
    }
  }

  loadAuditLog() {
    try {
      if (fs.existsSync(this.auditPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.auditPath, "utf8"));
        if (Array.isArray(parsed)) return parsed.slice(0, 200);
      }
    } catch {}
    return [];
  }

  saveAuditLog() {
    try {
      fs.writeFileSync(this.auditPath, JSON.stringify(this.auditLog.slice(0, 200), null, 2), "utf8");
    } catch {}
  }

  recordAuditEvent(eventType, detail = {}) {
    const entry = {
      ts: new Date().toISOString(),
      type: String(eventType || "info"),
      peerId: String(detail.peerId || ""),
      peerName: String(detail.peerName || ""),
      summary: String(detail.summary || "").slice(0, 180),
    };
    this.auditLog.unshift(entry);
    if (this.auditLog.length > 200) this.auditLog.length = 200;
    this.saveAuditLog();
    return entry;
  }

  getAuditLog(limit = 40) {
    return this.auditLog.slice(0, Math.max(1, Math.min(200, Number(limit) || 40)));
  }

  clearAuditLog() {
    this.auditLog = [];
    this.saveAuditLog();
    return [];
  }

  getProfileById(profileId) {
    return this.settings.profiles.find((p) => p.id === profileId) || this.settings.profiles[0];
  }

  setActiveSessionProfile(profileId) {
    this.activeSessionProfileId = profileId || null;
  }

  getEffectivePermissions() {
    const prof = this.getProfileById(this.activeSessionProfileId || "default");
    return { ...prof.permissions };
  }

  hasAnyUnattendedProfile() {
    return this.settings.profiles.some((p) => p.enabled && p.unattendedEnabled && Boolean(p.passwordHash));
  }

  getPublicSettings() {
    const defPerms = this.getProfileById("default").permissions;
    return {
      interactiveAccess: this.settings.interactiveAccess,
      rotatePinAfterSession: this.settings.rotatePinAfterSession !== false,
      regenerateIdOnDisconnect: Boolean(this.settings.regenerateIdOnDisconnect),
      whitelistEnabled: Boolean(this.settings.whitelistEnabled),
      whitelistEntries: [...this.settings.whitelistEntries],
      idleDisconnectEnabled: Boolean(this.settings.idleDisconnectEnabled),
      idleDisconnectMinutes: this.settings.idleDisconnectMinutes,
      hasAnyUnattendedProfile: this.hasAnyUnattendedProfile(),
      profiles: this.settings.profiles.map((p) => ({
        id: p.id,
        name: p.name,
        builtin: Boolean(p.builtin),
        enabled: Boolean(p.enabled),
        unattendedEnabled: Boolean(p.unattendedEnabled && p.passwordHash),
        hasPassword: Boolean(p.passwordHash),
        permissions: { ...p.permissions },
      })),
      // Effective permissions of currently active Host session (or default when idle)
      effectivePermissions: this.getEffectivePermissions(),
      // Backwards-compatible top-level mirrors of default profile
      ...defPerms,
    };
  }

  updateSettings(patch = {}) {
    if (["always", "visible-only", "never"].includes(patch.interactiveAccess)) {
      this.settings.interactiveAccess = patch.interactiveAccess;
    }
    if (typeof patch.rotatePinAfterSession === "boolean") {
      this.settings.rotatePinAfterSession = patch.rotatePinAfterSession;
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

  updateProfile(profileId, patch = {}) {
    const prof = this.settings.profiles.find((p) => p.id === profileId);
    if (!prof) throw new Error("Perfil no encontrado.");

    if (typeof patch.enabled === "boolean" && prof.id !== "default") {
      prof.enabled = patch.enabled;
    }
    if (typeof patch.unattendedEnabled === "boolean") {
      prof.unattendedEnabled = patch.unattendedEnabled && Boolean(prof.passwordHash);
    }
    if (patch.permissions && typeof patch.permissions === "object") {
      prof.permissions = normalizePermissions(patch.permissions, prof.permissions);
    }

    this.save();
    return this.getPublicSettings();
  }

  createCustomProfile(name) {
    const cleanName = String(name || "").trim().slice(0, 40);
    if (cleanName.length < 2) {
      throw new Error("Escribe un nombre de al menos 2 caracteres para el perfil.");
    }
    if (this.settings.profiles.length >= 12) {
      throw new Error("Límite máximo de 12 perfiles alcanzado.");
    }
    const id = `custom-${crypto.randomBytes(4).toString("hex")}`;
    const newProfile = {
      id,
      name: cleanName,
      builtin: false,
      enabled: true,
      unattendedEnabled: false,
      passwordHash: "",
      permissions: { ...createBuiltinProfiles()[0].permissions },
    };
    this.settings.profiles.push(newProfile);
    this.save();
    return { createdId: id, settings: this.getPublicSettings() };
  }

  deleteCustomProfile(profileId) {
    const idx = this.settings.profiles.findIndex((p) => p.id === profileId);
    if (idx < 0) return this.getPublicSettings();
    if (this.settings.profiles[idx].builtin) {
      throw new Error("Los perfiles predeterminados no se pueden eliminar.");
    }
    this.settings.profiles.splice(idx, 1);
    if (this.activeSessionProfileId === profileId) {
      this.activeSessionProfileId = null;
    }
    this.save();
    return this.getPublicSettings();
  }

  setProfilePassword(profileId, numericPin) {
    const prof = this.settings.profiles.find((p) => p.id === profileId);
    if (!prof) throw new Error("Perfil no encontrado.");

    const clean = String(numericPin || "").trim();
    if (!/^\d{6,12}$/.test(clean)) {
      throw new Error("La contraseña debe contener solo dígitos (entre 6 y 12 números).");
    }

    // Ensure no other profile already uses the exact same permanent PIN
    for (const other of this.settings.profiles) {
      if (other.id !== prof.id && other.passwordHash && verifySecret(clean, other.passwordHash)) {
        throw new Error(`Esa contraseña ya está asignada al perfil "${other.name}". Usa dígitos distintos.`);
      }
    }

    prof.passwordHash = hashSecret(clean);
    prof.unattendedEnabled = true;
    prof.enabled = true;
    this.save();
    return this.getPublicSettings();
  }

  clearProfilePassword(profileId) {
    const prof = this.settings.profiles.find((p) => p.id === profileId);
    if (!prof) return this.getPublicSettings();
    prof.passwordHash = "";
    prof.unattendedEnabled = false;
    this.save();
    return this.getPublicSettings();
  }

  findProfileMatchingPassword(candidate) {
    const clean = String(candidate || "").trim();
    if (!clean) return null;
    for (const prof of this.settings.profiles) {
      if (prof.enabled && prof.unattendedEnabled && prof.passwordHash) {
        if (verifySecret(clean, prof.passwordHash)) {
          return prof;
        }
      }
    }
    return null;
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
