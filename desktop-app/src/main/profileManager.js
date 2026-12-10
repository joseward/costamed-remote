const { app, dialog, nativeImage } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

function generateRandomAlias() {
  const num = crypto.randomInt(1000, 10000);
  return `Usuario-${num}`;
}

function getSystemAccountLabel() {
  const host = os.hostname();
  let user = "Usuario";
  try {
    user = os.userInfo().username || user;
  } catch {
    // ignore
  }
  return `${host} (${user})`;
}

class ProfileManager {
  constructor() {
    this.filePath = path.join(app.getPath("userData"), "profile-settings.json");
    this.profile = this.loadOrInit();
  }

  loadOrInit() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
        return {
          nameMode: ["random", "system", "custom"].includes(parsed.nameMode) ? parsed.nameMode : "random",
          randomName: parsed.randomName || generateRandomAlias(),
          customName: String(parsed.customName || "").slice(0, 48),
          avatarMode: parsed.avatarMode === "custom" ? "custom" : "none",
          customAvatarDataUrl:
            typeof parsed.customAvatarDataUrl === "string" && parsed.customAvatarDataUrl.startsWith("data:image/")
              ? parsed.customAvatarDataUrl
              : "",
        };
      }
    } catch (err) {
      console.error("[Profile] Error cargando perfil:", err.message);
    }

    // First launch after install: automatically generate a random privacy alias
    const initial = {
      nameMode: "random",
      randomName: generateRandomAlias(),
      customName: "",
      avatarMode: "none",
      customAvatarDataUrl: "",
    };
    this.profile = initial;
    this.save();
    return initial;
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.profile, null, 2), "utf8");
    } catch (err) {
      console.error("[Profile] Error guardando perfil:", err.message);
    }
  }

  getResolvedDisplayName() {
    if (this.profile.nameMode === "custom" && this.profile.customName.trim()) {
      return this.profile.customName.trim().slice(0, 48);
    }
    if (this.profile.nameMode === "system") {
      return getSystemAccountLabel();
    }
    return this.profile.randomName;
  }

  getResolvedAvatar() {
    if (this.profile.avatarMode === "custom" && this.profile.customAvatarDataUrl) {
      return this.profile.customAvatarDataUrl;
    }
    return "";
  }

  getPublicProfile() {
    return {
      nameMode: this.profile.nameMode,
      randomName: this.profile.randomName,
      systemName: getSystemAccountLabel(),
      customName: this.profile.customName,
      avatarMode: this.profile.avatarMode,
      customAvatarDataUrl: this.profile.customAvatarDataUrl,
      displayName: this.getResolvedDisplayName(),
      avatarDataUrl: this.getResolvedAvatar(),
    };
  }

  updateProfile(patch = {}) {
    if (["random", "system", "custom"].includes(patch.nameMode)) {
      this.profile.nameMode = patch.nameMode;
    }
    if (typeof patch.customName === "string") {
      this.profile.customName = patch.customName.trim().slice(0, 48);
    }
    if (patch.regenerateRandom) {
      this.profile.randomName = generateRandomAlias();
    }
    if (["none", "custom"].includes(patch.avatarMode)) {
      this.profile.avatarMode = patch.avatarMode;
    }
    if (patch.clearCustomAvatar) {
      this.profile.customAvatarDataUrl = "";
      this.profile.avatarMode = "none";
    }

    this.save();
    return this.getPublicProfile();
  }

  async pickCustomAvatar(parentWindow) {
    const res = await dialog.showOpenDialog(parentWindow || undefined, {
      title: "Seleccionar foto de perfil",
      properties: ["openFile"],
      filters: [{ name: "Imágenes", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }],
    });

    if (res.canceled || !res.filePaths || !res.filePaths.length) {
      return { canceled: true, profile: this.getPublicProfile() };
    }

    const filePath = res.filePaths[0];
    const img = nativeImage.createFromPath(filePath);
    if (img.isEmpty()) {
      throw new Error("No se pudo leer la imagen seleccionada.");
    }

    // Center-crop to square and resize to 128x128 JPEG (~6-12 KB) for instant signaling transfer
    const { width, height } = img.getSize();
    const side = Math.min(width, height);
    const cropped = img.crop({
      x: Math.floor((width - side) / 2),
      y: Math.floor((height - side) / 2),
      width: side,
      height: side,
    });
    const resized = cropped.resize({ width: 128, height: 128, quality: "good" });
    const jpegBuf = resized.toJPEG(82);
    const dataUrl = `data:image/jpeg;base64,${jpegBuf.toString("base64")}`;

    this.profile.customAvatarDataUrl = dataUrl;
    this.profile.avatarMode = "custom";
    this.save();

    return { canceled: false, profile: this.getPublicProfile() };
  }
}

module.exports = { ProfileManager };
