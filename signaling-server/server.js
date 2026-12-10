const http = require("http");
const os = require("os");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 9000);
const HOST = process.env.HOST || "0.0.0.0";

function buildIceServers() {
  const servers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
  ];

  // Optional TURN relay configured via Render Environment Variables (for strict corporate NATs)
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

  return servers;
}

/** @type {Map<string, { id: string, ws: import('ws').WebSocket, deviceName: string, avatar: string, isAlive: boolean }>} */
const peers = new Map();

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

function generateUniqueId() {
  for (let i = 0; i < 1000; i++) {
    // 9-digit ID between 100000000 and 999999999
    const num = crypto.randomInt(100000000, 1000000000);
    const id = String(num);
    if (!peers.has(id)) {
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

  const registerNewId = (name, nextAvatar) => {
    if (name && typeof name === "string") {
      deviceName = name.trim().slice(0, 64) || deviceName;
    }
    if (typeof nextAvatar === "string") {
      avatar = sanitizeAvatar(nextAvatar);
    }
    if (currentId && peers.has(currentId)) {
      peers.delete(currentId);
    }
    currentId = generateUniqueId();
    peers.set(currentId, { id: currentId, ws, deviceName, avatar, isAlive: true });
    console.log(`[+] Registrado ID ${formatId(currentId)} (${deviceName}) desde ${remoteAddr}`);
    sendJson(ws, {
      type: "registered",
      id: currentId,
      formattedId: formatId(currentId),
      deviceName,
      iceServers: buildIceServers(),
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
        registerNewId(msg.deviceName, msg.avatar);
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
        registerNewId(msg.deviceName || deviceName, typeof msg.avatar === "string" ? msg.avatar : avatar);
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
