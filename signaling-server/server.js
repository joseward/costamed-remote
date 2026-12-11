const http = require("http");
const https = require("https");
const os = require("os");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 9000);
const HOST = process.env.HOST || "0.0.0.0";

// Cached dynamic TURN credentials (Cloudflare Calls TURN or Metered.ca OpenRelay)
let cachedTurnEntry = null;
let cachedTurnExpiresAt = 0;

function httpsJsonRequest(urlString, options = {}, bodyStr = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlString);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: options.method || "GET",
        headers: options.headers || {},
        timeout: 6000,
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("timeout")));
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function fetchDynamicTurnServers() {
  if (cachedTurnEntry && Date.now() < cachedTurnExpiresAt) {
    return cachedTurnEntry;
  }

  // Option 1: Cloudflare Calls TURN (1 TB/month free)
  if (process.env.CLOUDFLARE_TURN_TOKEN_ID && process.env.CLOUDFLARE_TURN_API_TOKEN) {
    try {
      const payload = JSON.stringify({ ttl: 43200 });
      const res = await httpsJsonRequest(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${process.env.CLOUDFLARE_TURN_TOKEN_ID}/credentials/generate-ice-servers`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.CLOUDFLARE_TURN_API_TOKEN}`,
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(payload),
          },
        },
        payload
      );
      if (Array.isArray(res.iceServers) && res.iceServers.length) {
        cachedTurnEntry = res.iceServers;
        cachedTurnExpiresAt = Date.now() + 6 * 60 * 60 * 1000;
        return cachedTurnEntry;
      }
    } catch (err) {
      console.warn("[TURN] Error consultando Cloudflare TURN:", err.message);
    }
  }

  // Option 2: Metered.ca TURN (50 GB/month free)
  if (process.env.METERED_DOMAIN && process.env.METERED_API_KEY) {
    try {
      const res = await httpsJsonRequest(
        `https://${process.env.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(process.env.METERED_API_KEY)}`
      );
      if (Array.isArray(res) && res.length) {
        cachedTurnEntry = res;
        cachedTurnExpiresAt = Date.now() + 6 * 60 * 60 * 1000;
        return cachedTurnEntry;
      }
    } catch (err) {
      console.warn("[TURN] Error consultando Metered TURN:", err.message);
    }
  }

  return [];
}

async function buildIceServers() {
  const servers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ];

  // Static TURN configured via Render Environment Variables
  if (process.env.TURN_URLS) {
    const urls = process.env.TURN_URLS.split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length) {
      const turnEntry = { urls };
      if (process.env.TURN_USERNAME) turnEntry.username = process.env.TURN_USERNAME;
      if (process.env.TURN_CREDENTIAL) turnEntry.credential = process.env.TURN_CREDENTIAL;
      servers.push(turnEntry);
    }
  }

  // Dynamic TURN (Cloudflare / Metered)
  const dynamic = await fetchDynamicTurnServers();
  if (dynamic.length) {
    servers.push(...dynamic);
  }

  return servers;
}

/** @type {Map<string, { id: string, ws: import('ws').WebSocket, deviceName: string, avatar: string, isAlive: boolean }>} */
const peers = new Map();
// Track recently issued IDs to avoid reusing an ID right after a weekly rotation or disconnect
const recentlyUsedIds = new Set();
const MAX_RECENT_IDS = 50000;

function rememberId(id) {
  recentlyUsedIds.add(id);
  if (recentlyUsedIds.size > MAX_RECENT_IDS) {
    const oldest = recentlyUsedIds.values().next().value;
    if (oldest) recentlyUsedIds.delete(oldest);
  }
}

function sanitizeAvatar(raw) {
  if (typeof raw !== "string") return "";
  if (!raw.startsWith("data:image/")) return "";
  if (raw.length > 48000) return "";
  return raw;
}

function formatId(rawId) {
  return rawId.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");
}

function normalizeId(input) {
  return String(input || "").replace(/\D/g, "");
}

function generateUniqueId(avoidId = null) {
  for (let i = 0; i < 2000; i++) {
    // 9-digit ID between 100000000 and 999999999 (900 million space)
    const num = crypto.randomInt(100000000, 1000000000);
    const id = String(num);
    if (id !== avoidId && !peers.has(id) && !recentlyUsedIds.has(id)) {
      rememberId(id);
      return id;
    }
  }
  // Fallback ignoring history if recent set were ever saturated, still guaranteeing active uniqueness
  for (let i = 0; i < 2000; i++) {
    const num = crypto.randomInt(100000000, 1000000000);
    const id = String(num);
    if (id !== avoidId && !peers.has(id)) {
      rememberId(id);
      return id;
    }
  }
  throw new Error("No se pudo generar un ID único disponible.");
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getLocalIPs() {
  const nets = os.networkInterfaces();
  const results = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        results.push({ name, address: net.address });
      }
    }
  }
  return results;
}

const httpServer = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        service: "Costamed Remote Signaling Server",
        status: "ok",
        connectedPeers: peers.size,
        uptimeSeconds: Math.floor(process.uptime()),
      })
    );
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Costamed Remote Signaling Server activo.\n");
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (ws, req) => {
  let currentId = null;
  let deviceName = "Usuario";
  let avatar = "";
  const remoteAddr = req.socket.remoteAddress || "desconocido";

  const registerPeer = async (name, nextAvatar, preferredId = "", forceNew = false) => {
    if (name && typeof name === "string") {
      deviceName = name.trim().slice(0, 64) || deviceName;
    }
    if (typeof nextAvatar === "string") {
      avatar = sanitizeAvatar(nextAvatar);
    }
    const previousId = currentId;
    if (currentId && peers.has(currentId)) {
      peers.delete(currentId);
    }

    const cleanPreferred = normalizeId(preferredId);
    let assignedId = null;
    let rotated = false;

    if (!forceNew && cleanPreferred.length === 9 && !peers.has(cleanPreferred)) {
      assignedId = cleanPreferred;
      rememberId(assignedId);
    } else {
      assignedId = generateUniqueId(previousId || cleanPreferred || null);
      rotated = true;
    }

    currentId = assignedId;
    peers.set(currentId, { id: currentId, ws, deviceName, avatar, isAlive: true });
    console.log(`[+] Registrado ID ${formatId(currentId)} (${deviceName})${rotated ? " [nuevo]" : " [semanal]"} desde ${remoteAddr}`);
    const iceServers = await buildIceServers();
    sendJson(ws, {
      type: "registered",
      id: currentId,
      formattedId: formatId(currentId),
      rotated,
      deviceName,
      iceServers,
    });
  };

  ws.on("pong", () => {
    if (currentId && peers.has(currentId)) {
      peers.get(currentId).isAlive = true;
    }
  });

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString("utf8"));
    } catch {
      return;
    }

    switch (msg.type) {
      case "register": {
        registerPeer(msg.deviceName, msg.avatar, msg.preferredId, false);
        break;
      }

      case "update-profile": {
        if (typeof msg.deviceName === "string" && msg.deviceName.trim()) {
          deviceName = msg.deviceName.trim().slice(0, 64);
        }
        if (typeof msg.avatar === "string") {
          avatar = sanitizeAvatar(msg.avatar);
        }
        if (currentId && peers.has(currentId)) {
          const peer = peers.get(currentId);
          peer.deviceName = deviceName;
          peer.avatar = avatar;
        }
        break;
      }

      case "regenerate-id": {
        registerPeer(msg.deviceName || deviceName, typeof msg.avatar === "string" ? msg.avatar : avatar, "", true);
        break;
      }

      case "connect-request": {
        if (!currentId) {
          sendJson(ws, { type: "error", message: "Primero debes estar registrado." });
          return;
        }
        const targetId = normalizeId(msg.targetId);
        if (targetId.length !== 9) {
          sendJson(ws, { type: "connect-error", message: "El ID debe tener 9 dígitos." });
          return;
        }
        if (targetId === currentId) {
          sendJson(ws, { type: "connect-error", message: "No puedes conectarte a tu propio ID." });
          return;
        }
        const target = peers.get(targetId);
        if (!target) {
          sendJson(ws, {
            type: "connect-error",
            message: `El ID ${formatId(targetId)} no está conectado.`,
          });
          return;
        }
        console.log(`[>] Solicitud: ${formatId(currentId)} -> ${formatId(targetId)}`);
        sendJson(target.ws, {
          type: "incoming-request",
          fromId: currentId,
          fromFormattedId: formatId(currentId),
          fromName: deviceName,
          fromAvatar: avatar,
          pin: typeof msg.pin === "string" ? msg.pin : "",
          requestApproval: Boolean(msg.requestApproval),
        });
        break;
      }

      case "connect-response": {
        const targetId = normalizeId(msg.targetId);
        const target = peers.get(targetId);
        if (!target) return;
        sendJson(target.ws, {
          type: "connect-response",
          fromId: currentId,
          fromFormattedId: currentId ? formatId(currentId) : "",
          fromName: deviceName,
          fromAvatar: avatar,
          accepted: Boolean(msg.accepted),
          status: typeof msg.status === "string" ? msg.status : "",
          canAskApproval: msg.canAskApproval !== false,
          reason: msg.reason || "",
        });
        break;
      }

      case "webrtc-offer":
      case "webrtc-answer":
      case "webrtc-ice":
      case "session-end": {
        const targetId = normalizeId(msg.targetId);
        const target = peers.get(targetId);
        if (!target) return;
        sendJson(target.ws, {
          ...msg,
          fromId: currentId,
        });
        break;
      }

      default:
        break;
    }
  });

  ws.on("close", () => {
    if (currentId && peers.has(currentId)) {
      console.log(`[-] Desconectado ID ${formatId(currentId)} (${deviceName})`);
      peers.delete(currentId);
    }
  });

  ws.on("error", () => {
    if (currentId && peers.has(currentId)) {
      peers.delete(currentId);
    }
  });
});

// Heartbeat to prune stale sockets
const heartbeat = setInterval(() => {
  for (const [id, peer] of peers.entries()) {
    if (!peer.isAlive) {
      peer.ws.terminate();
      peers.delete(id);
      continue;
    }
    peer.isAlive = false;
    peer.ws.ping();
  }
}, 25000);

wss.on("close", () => {
  clearInterval(heartbeat);
});

httpServer.listen(PORT, HOST, () => {
  console.log("==================================================");
  console.log("  Costamed Remote - Servidor de Señalización");
  console.log("==================================================");
  console.log(`  Local:    ws://localhost:${PORT}`);
  for (const ip of getLocalIPs()) {
    console.log(`  Red LAN:  ws://${ip.address}:${PORT}  (${ip.name})`);
  }
  console.log(`  Estado:   http://localhost:${PORT}/health`);
  console.log("==================================================");
});
