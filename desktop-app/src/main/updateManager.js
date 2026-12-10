const { app, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const https = require("https");
const { autoUpdater } = require("electron-updater");

const GITHUB_OWNER = "joseward";
const GITHUB_REPO = "costamed-remote";
const REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function compareSemver(a, b) {
  const pa = String(a || "0.0.0").replace(/^v/i, "").split("-")[0].split(".").map(Number);
  const pb = String(b || "0.0.0").replace(/^v/i, "").split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

function fetchLatestGitHubRelease() {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname: "api.github.com",
        path: `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
        headers: {
          "User-Agent": `Costamed-Remote/${app.getVersion()}`,
          Accept: "application/vnd.github+json",
        },
        timeout: 12000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode === 404) {
            resolve(null);
            return;
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`GitHub respondió HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy(new Error("Tiempo de espera agotado al consultar GitHub."));
    });
  });
}

class UpdateManager {
  constructor({ onStatusChange, onBeforeQuitForUpdate }) {
    this.onStatusChange = onStatusChange;
    this.onBeforeQuitForUpdate = onBeforeQuitForUpdate;
    this.configPath = path.join(app.getPath("userData"), "updater-config.json");
    this.config = this.loadConfig();

    this.state = {
      status: "idle", // idle | checking | available | not-available | downloading | downloaded | error
      currentVersion: app.getVersion(),
      latestVersion: null,
      releaseName: null,
      releaseNotes: "",
      releaseUrl: `${REPO_URL}/releases`,
      releaseDate: null,
      progress: 0,
      bytesPerSecond: 0,
      transferred: 0,
      total: 0,
      error: null,
      isPackaged: app.isPackaged,
      mode: this.config.mode, // 'notify' | 'auto'
      lastCheckedAt: this.config.lastCheckedAt,
      repoSlug: `${GITHUB_OWNER}/${GITHUB_REPO}`,
      autoInstallPending: false,
    };

    this.dailyInterval = null;
    this.startupTimer = null;
    this.checking = false;

    this.setupAutoUpdater();
  }

  loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.configPath, "utf8"));
        return {
          mode: parsed.mode === "auto" ? "auto" : "notify",
          lastCheckedAt: parsed.lastCheckedAt || null,
        };
      }
    } catch {
      // ignore corrupted config
    }
    return { mode: "notify", lastCheckedAt: null };
  }

  saveConfig() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), "utf8");
    } catch (err) {
      console.error("[Updater] No se pudo guardar configuración:", err.message);
    }
  }

  emitState(patch = {}) {
    this.state = { ...this.state, ...patch };
    this.onStatusChange?.(this.state);
  }

  getState() {
    return { ...this.state };
  }

  setMode(mode) {
    const normalized = mode === "auto" ? "auto" : "notify";
    this.config.mode = normalized;
    this.saveConfig();
    if (app.isPackaged) {
      autoUpdater.autoDownload = normalized === "auto";
    }
    this.emitState({ mode: normalized });
    return this.getState();
  }

  setupAutoUpdater() {
    autoUpdater.autoDownload = this.config.mode === "auto";
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.autoRunAppAfterInstall = true;
    autoUpdater.allowPrerelease = false;

    if (app.isPackaged) {
      autoUpdater.setFeedURL({
        provider: "github",
        owner: GITHUB_OWNER,
        repo: GITHUB_REPO,
      });
    }

    autoUpdater.on("checking-for-update", () => {
      this.emitState({
        status: "checking",
        error: null,
        progress: 0,
      });
    });

    autoUpdater.on("update-available", (info) => {
      this.markCheckedNow();
      const notes = Array.isArray(info.releaseNotes)
        ? info.releaseNotes.map((n) => n.note || "").join("\n")
        : String(info.releaseNotes || "");

      this.emitState({
        status: "available",
        latestVersion: info.version,
        releaseName: info.releaseName || `Costamed Remote v${info.version}`,
        releaseNotes: notes,
        releaseDate: info.releaseDate || null,
        releaseUrl: `${REPO_URL}/releases/tag/v${info.version}`,
        error: null,
      });
    });

    autoUpdater.on("update-not-available", (info) => {
      this.markCheckedNow();
      this.emitState({
        status: "not-available",
        latestVersion: info?.version || app.getVersion(),
        error: null,
      });
    });

    autoUpdater.on("download-progress", (p) => {
      this.emitState({
        status: "downloading",
        progress: Math.round(p.percent || 0),
        bytesPerSecond: p.bytesPerSecond || 0,
        transferred: p.transferred || 0,
        total: p.total || 0,
      });
    });

    autoUpdater.on("update-downloaded", (info) => {
      this.emitState({
        status: "downloaded",
        latestVersion: info.version,
        progress: 100,
        autoInstallPending: this.config.mode === "auto",
      });
    });

    autoUpdater.on("error", (err) => {
      this.checking = false;
      this.emitState({
        status: "error",
        error: err?.message || "Error al comprobar actualizaciones en GitHub.",
      });
    });
  }

  markCheckedNow() {
    this.checking = false;
    const nowIso = new Date().toISOString();
    this.config.lastCheckedAt = nowIso;
    this.saveConfig();
    this.state.lastCheckedAt = nowIso;
  }

  startDailyScheduler() {
    // Check 6 seconds after launch if >= 24h have elapsed since last check
    this.startupTimer = setTimeout(() => {
      this.checkIfDueDaily();
    }, 6000);

    // Re-evaluate every hour so long-running workstations still update once per day
    this.dailyInterval = setInterval(() => {
      this.checkIfDueDaily();
    }, 60 * 60 * 1000);
  }

  stopScheduler() {
    if (this.startupTimer) clearTimeout(this.startupTimer);
    if (this.dailyInterval) clearInterval(this.dailyInterval);
  }

  isDueForDailyCheck() {
    if (!this.config.lastCheckedAt) return true;
    const lastMs = Date.parse(this.config.lastCheckedAt);
    if (Number.isNaN(lastMs)) return true;
    return Date.now() - lastMs >= ONE_DAY_MS;
  }

  async checkIfDueDaily() {
    if (!this.isDueForDailyCheck()) return;
    await this.checkForUpdates(false);
  }

  async checkForUpdates(isManual = true) {
    if (this.checking || this.state.status === "downloading") {
      return this.getState();
    }
    this.checking = true;

    if (app.isPackaged) {
      try {
        autoUpdater.autoDownload = this.config.mode === "auto";
        await autoUpdater.checkForUpdates();
      } catch (err) {
        this.checking = false;
        this.emitState({
          status: "error",
          error: isManual
            ? err?.message || "No se pudo conectar con GitHub Releases."
            : null,
        });
      }
      return this.getState();
    }

    // Development / non-packaged mode: query live GitHub Releases API so Update Center works immediately
    this.emitState({ status: "checking", error: null });
    try {
      const release = await fetchLatestGitHubRelease();
      this.markCheckedNow();

      if (!release) {
        this.emitState({
          status: "not-available",
          latestVersion: app.getVersion(),
          releaseName: "Sin releases publicados aún",
          releaseNotes: "Publica tu primer Release (.exe) en GitHub para distribuir actualizaciones automáticas.",
          releaseUrl: `${REPO_URL}/releases`,
          error: null,
        });
        return this.getState();
      }

      const remoteVer = String(release.tag_name || release.name || "0.0.0").replace(/^v/i, "");
      const hasNewer = compareSemver(remoteVer, app.getVersion()) > 0;

      this.emitState({
        status: hasNewer ? "available" : "not-available",
        latestVersion: remoteVer,
        releaseName: release.name || `Costamed Remote v${remoteVer}`,
        releaseNotes: release.body || "",
        releaseDate: release.published_at || null,
        releaseUrl: release.html_url || `${REPO_URL}/releases`,
        error: null,
      });
    } catch (err) {
      this.checking = false;
      this.emitState({
        status: "error",
        error: err?.message || "No se pudo consultar GitHub Releases.",
      });
    }

    return this.getState();
  }

  async downloadUpdate() {
    if (!app.isPackaged) {
      // In dev mode, open GitHub release page directly
      if (this.state.releaseUrl) {
        await shell.openExternal(this.state.releaseUrl);
      }
      return { openedExternal: true };
    }

    if (this.state.status === "downloaded") {
      return { alreadyDownloaded: true };
    }

    this.emitState({ status: "downloading", progress: 0, error: null });
    await autoUpdater.downloadUpdate();
    return { started: true };
  }

  quitAndInstallNow() {
    if (!app.isPackaged) {
      if (this.state.releaseUrl) shell.openExternal(this.state.releaseUrl);
      return false;
    }

    // Mark app as quitting and stop InputHelper/tray WITHOUT prematurely calling app.quit()
    try {
      this.onBeforeQuitForUpdate?.();
    } catch {
      // ignore
    }

    // isSilent = false (shows clean Windows NSIS progress bar while Costamed Remote is closed)
    // isForceRunAfter = true (reopens Costamed Remote automatically once installation finishes)
    autoUpdater.autoRunAppAfterInstall = true;
    autoUpdater.quitAndInstall(false, true);
    return true;
  }

  openReleasesPage() {
    shell.openExternal(this.state.releaseUrl || `${REPO_URL}/releases`);
  }
}

module.exports = { UpdateManager };
