const { app } = require("electron");
const fs = require("fs");
const path = require("path");

const MAX_HISTORY_ITEMS = 60;

class HistoryManager {
  constructor() {
    this.filePath = path.join(app.getPath("userData"), "connection-history.json");
    this.items = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.error("[History] Error cargando historial:", err.message);
    }
    return [];
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.items, null, 2), "utf8");
    } catch (err) {
      console.error("[History] Error guardando historial:", err.message);
    }
  }

  list() {
    return [...this.items].sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return Date.parse(b.lastConnectedAt || 0) - Date.parse(a.lastConnectedAt || 0);
    });
  }

  recordConnection({ id, name, avatar = "" }) {
    const cleanId = String(id || "").replace(/\D/g, "");
    if (cleanId.length !== 9) return this.list();

    const now = new Date().toISOString();
    const existingIdx = this.items.findIndex((i) => i.id === cleanId);

    if (existingIdx >= 0) {
      const existing = this.items[existingIdx];
      this.items[existingIdx] = {
        ...existing,
        name: name || existing.name || "Equipo remoto",
        avatar: avatar || existing.avatar || "",
        lastConnectedAt: now,
      };
    } else {
      this.items.unshift({
        id: cleanId,
        name: name || "Equipo remoto",
        alias: "",
        avatar: avatar || "",
        favorite: false,
        lastConnectedAt: now,
      });
    }

    // Keep all favorites + up to MAX_HISTORY_ITEMS non-favorites
    const favs = this.items.filter((i) => i.favorite);
    const nonFavs = this.items
      .filter((i) => !i.favorite)
      .sort((a, b) => Date.parse(b.lastConnectedAt || 0) - Date.parse(a.lastConnectedAt || 0))
      .slice(0, MAX_HISTORY_ITEMS);
    this.items = [...favs, ...nonFavs];

    this.save();
    return this.list();
  }

  toggleFavorite(id) {
    const cleanId = String(id || "").replace(/\D/g, "");
    const item = this.items.find((i) => i.id === cleanId);
    if (item) {
      item.favorite = !item.favorite;
      this.save();
    }
    return this.list();
  }

  setAlias(id, alias) {
    const cleanId = String(id || "").replace(/\D/g, "");
    const item = this.items.find((i) => i.id === cleanId);
    if (item) {
      item.alias = String(alias || "").trim().slice(0, 48);
      this.save();
    }
    return this.list();
  }

  remove(id) {
    const cleanId = String(id || "").replace(/\D/g, "");
    this.items = this.items.filter((i) => i.id !== cleanId);
    this.save();
    return this.list();
  }
}

module.exports = { HistoryManager };
