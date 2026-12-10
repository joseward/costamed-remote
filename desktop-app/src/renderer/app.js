import { RemoteSession } from "./webrtc.js";
import { getNormalizedVideoCoords, isModifierVk, mapKeyEventToInput } from "./inputMapper.js";

const api = window.costamedAPI;

// DOM Elements
const elDeviceSubtitle = document.getElementById("device-subtitle");
const elServerDot = document.getElementById("server-status-dot");
const elServerText = document.getElementById("server-status-text");
const elSettingsBar = document.getElementById("server-settings-bar");
const elInputServerUrl = document.getElementById("input-server-url");
const elMyId = document.getElementById("my-session-id");
const elMyPin = document.getElementById("my-session-pin");
const elChkAutoPin = document.getElementById("chk-auto-pin");
const elSelectLocalDisplay = document.getElementById("select-local-display");

const elConnectForm = document.getElementById("connect-form");
const elInputRemoteId = document.getElementById("input-remote-id");
const elInputRemotePin = document.getElementById("input-remote-pin");
const elSelectQuality = document.getElementById("select-quality");
const elBtnConnect = document.getElementById("btn-connect");
const elConnectFeedback = document.getElementById("connect-feedback");

const elHostBanner = document.getElementById("host-active-banner");
const elHostPeerLabel = document.getElementById("host-peer-label");

const elIncomingModal = document.getElementById("incoming-modal");
const elIncomingName = document.getElementById("incoming-peer-name");
const elIncomingId = document.getElementById("incoming-peer-id");

const elViewerOverlay = document.getElementById("viewer-overlay");
const elViewerPeerTitle = document.getElementById("viewer-peer-title");
const elViewerMask = document.getElementById("viewer-connecting-mask");
const elViewerMaskText = document.getElementById("viewer-mask-text");
const elRemoteVideo = document.getElementById("remote-video");
const elViewerRemoteDisplay = document.getElementById("viewer-remote-display");
const elViewerQuality = document.getElementById("viewer-quality");
const elMetricRtt = document.getElementById("metric-rtt");
const elMetricFps = document.getElementById("metric-fps");
const elMetricRes = document.getElementById("metric-res");
const elMetricCodec = document.getElementById("metric-codec");
const elToast = document.getElementById("toast");

// Update Center DOM Elements
const elBtnOpenUpdates = document.getElementById("btn-open-updates");
const elUpdateBtnDot = document.getElementById("update-btn-dot");
const elUpdateBtnLabel = document.getElementById("update-btn-label");
const elUpdateBanner = document.getElementById("update-banner");
const elUpdateBannerTitle = document.getElementById("update-banner-title");
const elUpdateBannerSub = document.getElementById("update-banner-sub");
const elBtnBannerAction = document.getElementById("btn-banner-action");
const elBtnBannerDismiss = document.getElementById("btn-banner-dismiss");

const elUpdateModal = document.getElementById("update-modal");
const elUpdCurrentVer = document.getElementById("upd-current-version");
const elUpdRuntimeTag = document.getElementById("upd-runtime-tag");
const elUpdLatestVer = document.getElementById("upd-latest-version");
const elUpdLastChecked = document.getElementById("upd-last-checked");
const elUpdStatusTitle = document.getElementById("upd-status-title");
const elUpdStatusDesc = document.getElementById("upd-status-desc");
const elUpdProgressWrap = document.getElementById("upd-progress-wrap");
const elUpdProgressFill = document.getElementById("upd-progress-fill");
const elUpdProgressText = document.getElementById("upd-progress-text");
const elUpdReleaseNotes = document.getElementById("upd-release-notes");
const elRadioUpdNotify = document.getElementById("radio-upd-notify");
const elRadioUpdAuto = document.getElementById("radio-upd-auto");
const elBtnUpdCheck = document.getElementById("btn-upd-check");
const elBtnUpdDownload = document.getElementById("btn-upd-download");
const elBtnUpdInstall = document.getElementById("btn-upd-install");

// Application State
let sysInfo = { hostname: "Equipo Windows", username: "Usuario", defaultServerUrl: "ws://localhost:9000" };
let serverUrl = "";
let ws = null;
let reconnectTimer = null;
let myId = "";
let myFormattedId = "";
let myPin = generatePin();
let localDisplays = [];

/** @type {RemoteSession | null} */
let hostSession = null;
/** @type {RemoteSession | null} */
let viewerSession = null;
let pendingIncoming = null;
let pendingOutboundTarget = null;
let toastTimer = null;

// Update Center State
let updateState = null;
let autoInstallCountdownTimer = null;
let autoInstallSecondsLeft = 0;
let bannerDismissedForVersion = null;

// Mouse coalescing state for lowest latency without flooding the DataChannel
let pendingMouseMove = null;
let mouseMoveRaf = null;
const pressedModifierVks = new Set();

function generatePin() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function formatId(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 9);
  return digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
}

function normalizeId(raw) {
  return String(raw || "").replace(/\D/g, "");
}

function showToast(message) {
  elToast.textContent = message;
  elToast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add("hidden"), 2500);
}

function setFeedback(text, kind = "info") {
  if (!text) {
    elConnectFeedback.classList.add("hidden");
    return;
  }
  elConnectFeedback.textContent = text;
  elConnectFeedback.className = `feedback ${kind}`;
}

function setServerStatus(state, label) {
  elServerDot.className = `status-dot ${state}`;
  elServerText.textContent = label;
}

function sendSignal(payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

// ---------- Displays ----------
async function refreshLocalDisplays() {
  localDisplays = await api.getDisplays();
  elSelectLocalDisplay.innerHTML = "";
  for (const d of localDisplays) {
    const opt = document.createElement("option");
    opt.value = d.sourceId;
    opt.dataset.displayId = d.displayId;
    opt.textContent = `${d.name} (${d.width}×${d.height})`;
    if (d.isPrimary) opt.selected = true;
    elSelectLocalDisplay.appendChild(opt);
  }
  await syncSelectedCaptureSource();
}

async function syncSelectedCaptureSource() {
  const opt = elSelectLocalDisplay.selectedOptions[0];
  if (!opt) return;
  await api.selectCaptureSource(opt.value, opt.dataset.displayId);
}

// ---------- Signaling WebSocket ----------
function connectSignaling() {
  clearTimeout(reconnectTimer);
  if (ws) {
    try { ws.close(); } catch {}
  }

  setServerStatus("", "Conectando al servidor...");

  try {
    ws = new WebSocket(serverUrl);
  } catch {
    setServerStatus("offline", "URL inválida");
    return;
  }

  ws.onopen = () => {
    setServerStatus("online", "En línea");
    sendSignal({
      type: "register",
      deviceName: `${sysInfo.hostname} (${sysInfo.username})`,
    });
  };

  ws.onmessage = async (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    switch (msg.type) {
      case "registered":
        myId = msg.id;
        myFormattedId = msg.formattedId;
        elMyId.textContent = myFormattedId;
        break;

      case "connect-error":
        pendingOutboundTarget = null;
        elBtnConnect.disabled = false;
        setFeedback(msg.message || "No se pudo conectar.", "error");
        break;

      case "incoming-request":
        await handleIncomingRequest(msg);
        break;

      case "connect-response":
        await handleConnectResponse(msg);
        break;

      case "webrtc-offer":
        if (viewerSession && viewerSession.peerId === msg.fromId) {
          await viewerSession.handleOffer(msg.sdp);
        }
        break;

      case "webrtc-answer":
        if (hostSession && hostSession.peerId === msg.fromId) {
          await hostSession.handleAnswer(msg.sdp);
        }
        break;

      case "webrtc-ice":
        if (hostSession && hostSession.peerId === msg.fromId) {
          await hostSession.handleIceCandidate(msg.candidate);
        } else if (viewerSession && viewerSession.peerId === msg.fromId) {
          await viewerSession.handleIceCandidate(msg.candidate);
        }
        break;

      case "session-end":
        if (hostSession && hostSession.peerId === msg.fromId) {
          closeHostSession(false);
          showToast("El usuario remoto cerró la sesión.");
        }
        if (viewerSession && viewerSession.peerId === msg.fromId) {
          closeViewerSession(false);
          showToast(msg.reason || "El equipo remoto finalizó la sesión.");
        }
        break;

      default:
        break;
    }
  };

  ws.onclose = () => {
    setServerStatus("offline", "Desconectado — reintentando...");
    elMyId.textContent = "--- --- ---";
    reconnectTimer = setTimeout(connectSignaling, 3000);
  };

  ws.onerror = () => {
    setServerStatus("offline", "Sin conexión al servidor");
  };
}

// ---------- Host Flow ----------
async function handleIncomingRequest(msg) {
  if (hostSession) {
    sendSignal({
      type: "connect-response",
      targetId: msg.fromId,
      accepted: false,
      reason: "Este equipo ya tiene una sesión remota activa.",
    });
    return;
  }

  // Auto-accept when PIN matches and option is enabled
  if (elChkAutoPin.checked && msg.pin && msg.pin.trim() === myPin) {
    await acceptIncomingConnection(msg);
    showToast(`Conexión automática aceptada (PIN) de ${msg.fromName}`);
    return;
  }

  pendingIncoming = msg;
  elIncomingName.textContent = msg.fromName || "Usuario Costamed Remote";
  elIncomingId.textContent = `ID: ${msg.fromFormattedId || formatId(msg.fromId)}`;
  elIncomingModal.classList.remove("hidden");
}

async function acceptIncomingConnection(req) {
  pendingIncoming = null;
  elIncomingModal.classList.add("hidden");

  await syncSelectedCaptureSource();

  hostSession = new RemoteSession({
    role: "host",
    peerId: req.fromId,
    sendSignal,
    onStateChange: (state) => {
      if (state === "failed" || state === "closed" || state === "disconnected") {
        closeHostSession(false);
      }
    },
    onControlMessage: async (msg) => {
      if (msg.type === "channel-open") {
        // Send available displays to viewer
        const displays = await api.getDisplays();
        localDisplays = displays;
        const currentSource = elSelectLocalDisplay.value;
        hostSession?.sendReliable({
          t: "displays",
          displays: displays.map((d) => ({
            sourceId: d.sourceId,
            displayId: d.displayId,
            name: d.name,
            width: d.width,
            height: d.height,
          })),
          activeSourceId: currentSource,
        });
        return;
      }

      if (msg.t === "switch-display" && msg.sourceId) {
        const match = localDisplays.find((d) => d.sourceId === msg.sourceId);
        if (match) {
          elSelectLocalDisplay.value = match.sourceId;
          await api.selectCaptureSource(match.sourceId, match.displayId);
          await hostSession?.captureAndAttachScreen(msg.preset || "low-latency");
        }
        return;
      }

      if (msg.t === "set-quality" && msg.preset) {
        await hostSession?.applyEncodingPreset(msg.preset);
        return;
      }

      // Inject native Win32 mouse/keyboard input
      api.injectInput(msg);
    },
  });

  try {
    await hostSession.startAsHost("low-latency");
    elHostPeerLabel.textContent = `Controlado por ${req.fromName} (ID ${req.fromFormattedId || formatId(req.fromId)})`;
    elHostBanner.classList.remove("hidden");

    sendSignal({
      type: "connect-response",
      targetId: req.fromId,
      accepted: true,
    });

    await hostSession.createAndSendOffer();
  } catch (err) {
    console.error("[Host] Error iniciando captura:", err);
    closeHostSession(false);
    sendSignal({
      type: "connect-response",
      targetId: req.fromId,
      accepted: false,
      reason: "Error al iniciar la captura de pantalla en el equipo remoto.",
    });
  }
}

function closeHostSession(notifyPeer = true) {
  if (!hostSession) return;
  const peerId = hostSession.peerId;
  hostSession.close();
  hostSession = null;
  elHostBanner.classList.add("hidden");
  if (notifyPeer) {
    sendSignal({
      type: "session-end",
      targetId: peerId,
      reason: "El anfitrión finalizó la sesión.",
    });
  }
  maybeStartAutoInstallCountdown();
}

// ---------- Viewer Flow ----------
async function handleConnectResponse(msg) {
  if (!pendingOutboundTarget || pendingOutboundTarget !== msg.fromId) return;

  if (!msg.accepted) {
    pendingOutboundTarget = null;
    elBtnConnect.disabled = false;
    setFeedback(msg.reason || "El usuario remoto rechazó la solicitud.", "error");
    return;
  }

  setFeedback("", "info");
  elBtnConnect.disabled = false;
  pendingOutboundTarget = null;

  openViewerOverlay(msg.fromId, msg.fromName || formatId(msg.fromId));

  const preset = elSelectQuality.value;
  elViewerQuality.value = preset;

  viewerSession = new RemoteSession({
    role: "viewer",
    peerId: msg.fromId,
    sendSignal,
    onRemoteStream: (stream) => {
      elRemoteVideo.srcObject = stream;
      elRemoteVideo.play().catch(() => {});
      elViewerMask.classList.add("hidden");
      elRemoteVideo.focus();
      viewerSession?.sendReliable({ t: "set-quality", preset: elViewerQuality.value });
    },
    onStateChange: (state) => {
      if (state === "connected") {
        elViewerMask.classList.add("hidden");
      } else if (state === "failed" || state === "closed") {
        closeViewerSession(false);
        showToast("Conexión P2P finalizada.");
      }
    },
    onControlMessage: (data) => {
      if (data.t === "displays" && Array.isArray(data.displays)) {
        populateRemoteDisplays(data.displays, data.activeSourceId);
      }
    },
    onStats: (stats) => {
      updateTelemetryHud(stats);
    },
  });

  await viewerSession.prepareViewer();
}

function openViewerOverlay(peerId, peerName) {
  elViewerPeerTitle.textContent = `${peerName} · ${formatId(peerId)}`;
  elViewerMaskText.textContent = "Estableciendo enlace P2P de baja latencia...";
  elViewerMask.classList.remove("hidden");
  elViewerRemoteDisplay.classList.add("hidden");
  elViewerOverlay.classList.remove("hidden");
}

function populateRemoteDisplays(displays, activeSourceId) {
  if (displays.length <= 1) {
    elViewerRemoteDisplay.classList.add("hidden");
    return;
  }
  elViewerRemoteDisplay.innerHTML = "";
  for (const d of displays) {
    const opt = document.createElement("option");
    opt.value = d.sourceId;
    opt.textContent = `${d.name} (${d.width}×${d.height})`;
    if (d.sourceId === activeSourceId) opt.selected = true;
    elViewerRemoteDisplay.appendChild(opt);
  }
  elViewerRemoteDisplay.classList.remove("hidden");
}

function updateTelemetryHud(stats) {
  if (stats.rttMs != null) {
    elMetricRtt.textContent = `RTT ${stats.rttMs} ms`;
    elMetricRtt.className =
      "metric-pill " + (stats.rttMs <= 25 ? "good" : stats.rttMs <= 65 ? "mid" : "bad");
  }
  elMetricFps.textContent = `${stats.fps} FPS`;
  if (stats.width && stats.height) {
    elMetricRes.textContent = `${stats.width}×${stats.height}`;
  }
  elMetricCodec.textContent = stats.bitrateMbps > 0 ? `${stats.codec} · ${stats.bitrateMbps} Mbps` : stats.codec;
}

function releaseHeldModifiers() {
  if (!viewerSession) return;
  for (const vk of pressedModifierVks) {
    viewerSession.sendReliable({ t: "ku", vk, ext: 0 });
  }
  pressedModifierVks.clear();
}

function closeViewerSession(notifyPeer = true) {
  releaseHeldModifiers();
  if (mouseMoveRaf) {
    cancelAnimationFrame(mouseMoveRaf);
    mouseMoveRaf = null;
  }
  pendingMouseMove = null;

  if (viewerSession) {
    const peerId = viewerSession.peerId;
    viewerSession.close();
    viewerSession = null;
    if (notifyPeer) {
      sendSignal({ type: "session-end", targetId: peerId });
    }
  }
  elRemoteVideo.srcObject = null;
  elViewerOverlay.classList.add("hidden");
  maybeStartAutoInstallCountdown();
}

// ---------- Viewer Input Capture ----------
function scheduleMouseMove(nx, ny) {
  pendingMouseMove = { nx, ny };
  if (mouseMoveRaf) return;
  mouseMoveRaf = requestAnimationFrame(() => {
    mouseMoveRaf = null;
    if (pendingMouseMove && viewerSession) {
      viewerSession.sendMouseMove(pendingMouseMove.nx, pendingMouseMove.ny);
      pendingMouseMove = null;
    }
  });
}

elRemoteVideo.addEventListener("mousemove", (e) => {
  if (!viewerSession) return;
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  scheduleMouseMove(coords.x, coords.y);
});

elRemoteVideo.addEventListener("mousedown", (e) => {
  if (!viewerSession) return;
  e.preventDefault();
  elRemoteVideo.focus();
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  viewerSession.sendReliable({ t: "md", b: e.button, x: coords.x, y: coords.y });
});

elRemoteVideo.addEventListener("mouseup", (e) => {
  if (!viewerSession) return;
  e.preventDefault();
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  viewerSession.sendReliable({ t: "mu", b: e.button, x: coords.x, y: coords.y });
});

elRemoteVideo.addEventListener("contextmenu", (e) => {
  if (viewerSession) e.preventDefault();
});

elRemoteVideo.addEventListener(
  "wheel",
  (e) => {
    if (!viewerSession) return;
    e.preventDefault();
    // Standard Windows WHEEL_DELTA = 120 per notch; invert deltaY for Windows convention
    const dy = e.deltaY !== 0 ? Math.round(-Math.sign(e.deltaY) * Math.min(360, Math.max(120, Math.abs(e.deltaY)))) : 0;
    const dx = e.deltaX !== 0 ? Math.round(Math.sign(e.deltaX) * 120) : 0;
    viewerSession.sendReliable({ t: "mw", dy, dx });
  },
  { passive: false }
);

window.addEventListener("keydown", (e) => {
  if (!viewerSession || elViewerOverlay.classList.contains("hidden")) return;
  // Don't hijack toolbar selects if focused
  if (document.activeElement && document.activeElement.tagName === "SELECT") return;

  e.preventDefault();
  e.stopPropagation();

  const mapped = mapKeyEventToInput(e, true);
  if (!mapped) return;
  if (mapped.t === "kd" && isModifierVk(mapped.vk)) {
    pressedModifierVks.add(mapped.vk);
  }
  viewerSession.sendReliable(mapped);
});

window.addEventListener("keyup", (e) => {
  if (!viewerSession || elViewerOverlay.classList.contains("hidden")) return;
  if (document.activeElement && document.activeElement.tagName === "SELECT") return;

  e.preventDefault();
  e.stopPropagation();

  const mapped = mapKeyEventToInput(e, false);
  if (!mapped) return;
  if (mapped.t === "ku" && isModifierVk(mapped.vk)) {
    pressedModifierVks.delete(mapped.vk);
  }
  viewerSession.sendReliable(mapped);
});

window.addEventListener("blur", () => {
  releaseHeldModifiers();
});

// ---------- UI Event Wiring ----------
document.getElementById("btn-toggle-settings").addEventListener("click", () => {
  elSettingsBar.classList.toggle("hidden");
});

document.getElementById("btn-save-server").addEventListener("click", () => {
  const nextUrl = elInputServerUrl.value.trim();
  if (!nextUrl.startsWith("ws://") && !nextUrl.startsWith("wss://")) {
    showToast("La URL debe empezar con ws:// o wss://");
    return;
  }
  serverUrl = nextUrl;
  localStorage.setItem("costamed.serverUrl", serverUrl);
  elSettingsBar.classList.add("hidden");
  connectSignaling();
  showToast("Servidor actualizado");
});

document.getElementById("btn-copy-id").addEventListener("click", async () => {
  if (!myFormattedId) return;
  await api.copyText(myFormattedId);
  showToast(`ID copiado: ${myFormattedId}`);
});

document.getElementById("btn-regen-id").addEventListener("click", () => {
  if (hostSession) {
    showToast("Finaliza la sesión activa antes de generar un nuevo ID.");
    return;
  }
  sendSignal({ type: "regenerate-id" });
  showToast("Generando nuevo ID de sesión...");
});

document.getElementById("btn-copy-pin").addEventListener("click", async () => {
  await api.copyText(myPin);
  showToast("PIN copiado");
});

document.getElementById("btn-regen-pin").addEventListener("click", () => {
  myPin = generatePin();
  elMyPin.textContent = myPin;
  showToast("PIN actualizado");
});

document.getElementById("btn-refresh-displays").addEventListener("click", refreshLocalDisplays);

elSelectLocalDisplay.addEventListener("change", async () => {
  await syncSelectedCaptureSource();
  if (hostSession) {
    await hostSession.captureAndAttachScreen("low-latency");
  }
});

elInputRemoteId.addEventListener("input", () => {
  elInputRemoteId.value = formatId(elInputRemoteId.value);
});

elConnectForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const targetId = normalizeId(elInputRemoteId.value);
  if (targetId.length !== 9) {
    setFeedback("Ingresa un ID válido de 9 dígitos.", "error");
    return;
  }
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    setFeedback("No hay conexión con el servidor de señalización.", "error");
    return;
  }
  if (targetId === myId) {
    setFeedback("No puedes conectarte a tu propio ID.", "error");
    return;
  }

  pendingOutboundTarget = targetId;
  elBtnConnect.disabled = true;
  setFeedback(`Solicitando acceso al equipo ${formatId(targetId)}...`, "info");

  sendSignal({
    type: "connect-request",
    targetId,
    pin: elInputRemotePin.value.trim(),
  });
});

document.getElementById("btn-accept-incoming").addEventListener("click", async () => {
  if (!pendingIncoming) return;
  await acceptIncomingConnection(pendingIncoming);
});

document.getElementById("btn-reject-incoming").addEventListener("click", () => {
  if (!pendingIncoming) return;
  sendSignal({
    type: "connect-response",
    targetId: pendingIncoming.fromId,
    accepted: false,
    reason: "El usuario rechazó la conexión.",
  });
  pendingIncoming = null;
  elIncomingModal.classList.add("hidden");
});

document.getElementById("btn-host-disconnect").addEventListener("click", () => {
  closeHostSession(true);
  showToast("Sesión finalizada");
});

document.getElementById("btn-viewer-disconnect").addEventListener("click", () => {
  closeViewerSession(true);
});

document.getElementById("btn-viewer-fullscreen").addEventListener("click", async () => {
  await api.toggleFullscreen();
  elRemoteVideo.focus();
});

elViewerQuality.addEventListener("change", () => {
  viewerSession?.sendReliable({ t: "set-quality", preset: elViewerQuality.value });
  elRemoteVideo.focus();
});

elViewerRemoteDisplay.addEventListener("change", () => {
  viewerSession?.sendReliable({
    t: "switch-display",
    sourceId: elViewerRemoteDisplay.value,
    preset: elViewerQuality.value,
  });
  elRemoteVideo.focus();
});

document.querySelectorAll("[data-combo]").forEach((btn) => {
  btn.addEventListener("click", () => {
    viewerSession?.sendReliable({ t: "combo", name: btn.dataset.combo });
    elRemoteVideo.focus();
  });
});

// ---------- Update Center (GitHub Releases) ----------
function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso) {
  if (!iso) return "Sin comprobar";
  try {
    const d = new Date(iso);
    return d.toLocaleString("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Reciente";
  }
}

function isRemoteSessionActive() {
  return Boolean(hostSession || viewerSession);
}

function cancelAutoInstallCountdown() {
  if (autoInstallCountdownTimer) {
    clearInterval(autoInstallCountdownTimer);
    autoInstallCountdownTimer = null;
  }
  autoInstallSecondsLeft = 0;
}

function maybeStartAutoInstallCountdown() {
  if (!updateState || updateState.status !== "downloaded") return;
  if (updateState.mode !== "auto" || !updateState.isPackaged) return;
  if (isRemoteSessionActive()) return;
  if (bannerDismissedForVersion === updateState.latestVersion) return;
  if (autoInstallCountdownTimer) return;

  autoInstallSecondsLeft = 10;
  elUpdateBanner.classList.remove("hidden");
  elBtnBannerAction.textContent = "Cerrar e instalar ya";
  elBtnBannerDismiss.textContent = "Posponer";

  const tick = () => {
    if (isRemoteSessionActive()) {
      cancelAutoInstallCountdown();
      renderUpdateState(updateState);
      return;
    }
    elUpdateBannerTitle.textContent = `Actualización automática v${updateState.latestVersion} lista`;
    elUpdateBannerSub.textContent = `Costamed Remote se cerrará en ${autoInstallSecondsLeft}s para instalar y volverá a abrirse automáticamente.`;
    if (autoInstallSecondsLeft <= 0) {
      cancelAutoInstallCountdown();
      api.updaterInstallNow();
      return;
    }
    autoInstallSecondsLeft -= 1;
  };

  tick();
  autoInstallCountdownTimer = setInterval(tick, 1000);
}

function renderUpdateState(state) {
  if (!state) return;
  updateState = state;

  elUpdCurrentVer.textContent = `v${state.currentVersion || "1.0.0"}`;
  elUpdRuntimeTag.textContent = state.isPackaged ? "Instalador Windows (.exe)" : "Modo desarrollo";
  elUpdLatestVer.textContent = state.latestVersion ? `v${state.latestVersion}` : "—";
  elUpdLastChecked.textContent = `Revisado: ${formatDateTime(state.lastCheckedAt)}`;

  elRadioUpdNotify.checked = state.mode !== "auto";
  elRadioUpdAuto.checked = state.mode === "auto";

  // Reset visibility
  elBtnUpdCheck.disabled = state.status === "checking" || state.status === "downloading";
  elBtnUpdDownload.classList.add("hidden");
  elBtnUpdInstall.classList.add("hidden");
  elUpdProgressWrap.classList.add("hidden");

  if (state.releaseNotes && state.releaseNotes.trim()) {
    elUpdReleaseNotes.textContent = state.releaseNotes.trim();
    elUpdReleaseNotes.classList.remove("hidden");
  } else {
    elUpdReleaseNotes.classList.add("hidden");
  }

  // Topbar pill indicator & modal details
  elBtnOpenUpdates.classList.remove("has-update");
  elUpdateBtnDot.classList.add("hidden");

  switch (state.status) {
    case "checking":
      elUpdateBtnLabel.textContent = "↻ Comprobando...";
      elUpdStatusTitle.textContent = "Consultando GitHub Releases...";
      elUpdStatusDesc.textContent = `Buscando nuevas versiones en ${state.repoSlug}.`;
      break;

    case "available":
      elBtnOpenUpdates.classList.add("has-update");
      elUpdateBtnDot.classList.remove("hidden");
      elUpdateBtnLabel.textContent = `Nueva v${state.latestVersion}`;
      elUpdStatusTitle.textContent = `Nueva versión disponible: v${state.latestVersion}`;
      elUpdStatusDesc.textContent = state.isPackaged
        ? "Lista para descargar e instalar desde GitHub."
        : "Detectada en GitHub Releases. Instala la versión empaquetada (.exe) para actualizar en 1 clic.";
      elBtnUpdDownload.classList.remove("hidden");
      elBtnUpdDownload.textContent = state.isPackaged ? "Descargar actualización" : "Abrir descarga en GitHub";

      if (bannerDismissedForVersion !== state.latestVersion) {
        elUpdateBannerTitle.textContent = `Nueva versión disponible: Costamed Remote v${state.latestVersion}`;
        elUpdateBannerSub.textContent =
          "Se cerrará la app durante la instalación y volverá a abrirse actualizada automáticamente.";
        elBtnBannerAction.textContent = state.isPackaged ? "Descargar e instalar" : "Ver actualización";
        elBtnBannerDismiss.textContent = "Más tarde";
        elUpdateBanner.classList.remove("hidden");
      }
      break;

    case "downloading": {
      elBtnOpenUpdates.classList.add("has-update");
      elUpdateBtnDot.classList.remove("hidden");
      elUpdateBtnLabel.textContent = `Descargando ${state.progress}%`;
      elUpdStatusTitle.textContent = `Descargando Costamed Remote v${state.latestVersion}...`;
      const speed = state.bytesPerSecond ? ` · ${formatBytes(state.bytesPerSecond)}/s` : "";
      elUpdStatusDesc.textContent = `Descargando desde GitHub Releases (${formatBytes(state.transferred)} / ${formatBytes(state.total)}${speed}).`;
      elUpdProgressWrap.classList.remove("hidden");
      elUpdProgressFill.style.width = `${state.progress}%`;
      elUpdProgressText.textContent = `${state.progress}%`;
      break;
    }

    case "downloaded":
      elBtnOpenUpdates.classList.add("has-update");
      elUpdateBtnDot.classList.remove("hidden");
      elUpdateBtnLabel.textContent = `Instalar v${state.latestVersion}`;
      elUpdStatusTitle.textContent = `Actualización v${state.latestVersion} lista para instalar`;
      elUpdStatusDesc.textContent =
        "Al instalar, Costamed Remote se cerrará por completo hasta finalizar la instalación y se abrirá automáticamente.";
      elUpdProgressWrap.classList.remove("hidden");
      elUpdProgressFill.style.width = "100%";
      elUpdProgressText.textContent = "100% — Descarga verificada";
      elBtnUpdInstall.classList.remove("hidden");

      if (state.mode === "auto" && state.isPackaged) {
        if (isRemoteSessionActive()) {
          elUpdateBannerTitle.textContent = `Actualización v${state.latestVersion} descargada`;
          elUpdateBannerSub.textContent =
            "Esperando a que finalice la sesión remota activa para instalar automáticamente.";
          elBtnBannerAction.textContent = "Instalar ahora";
          elBtnBannerDismiss.textContent = "Posponer";
          elUpdateBanner.classList.remove("hidden");
        } else {
          maybeStartAutoInstallCountdown();
        }
      } else if (bannerDismissedForVersion !== state.latestVersion) {
        elUpdateBannerTitle.textContent = `Actualización v${state.latestVersion} lista para instalar`;
        elUpdateBannerSub.textContent =
          "La aplicación se cerrará por completo mientras se instala y volverá a abrir sola.";
        elBtnBannerAction.textContent = "Cerrar e instalar ahora";
        elBtnBannerDismiss.textContent = "Más tarde";
        elUpdateBanner.classList.remove("hidden");
      }
      break;

    case "not-available":
      elUpdateBtnLabel.textContent = "↻ Actualizaciones";
      elUpdStatusTitle.textContent = "Costamed Remote está actualizado";
      elUpdStatusDesc.textContent =
        state.releaseName === "Sin releases publicados aún"
          ? `Aún no hay Releases publicados en ${state.repoSlug}. En cuanto subas un .exe a Releases, aparecerá aquí.`
          : `Tienes la versión más reciente (v${state.currentVersion}). Próxima revisión automática en 24 horas.`;
      elUpdateBanner.classList.add("hidden");
      break;

    case "error":
      elUpdateBtnLabel.textContent = "↻ Actualizaciones";
      elUpdStatusTitle.textContent = "No se pudo comprobar actualizaciones";
      elUpdStatusDesc.textContent = state.error || "Verifica tu conexión a Internet o intenta más tarde.";
      break;

    default:
      elUpdateBtnLabel.textContent = "↻ Actualizaciones";
      elUpdStatusTitle.textContent = "Listo para comprobar actualizaciones";
      elUpdStatusDesc.textContent =
        "Costamed Remote comprueba automáticamente 1 vez al día si hay correcciones en GitHub.";
      break;
  }
}

elBtnOpenUpdates.addEventListener("click", async () => {
  elUpdateModal.classList.remove("hidden");
  const st = await api.updaterGetState();
  renderUpdateState(st);
});

document.getElementById("btn-close-update-modal").addEventListener("click", () => {
  elUpdateModal.classList.add("hidden");
});

elUpdateModal.addEventListener("click", (e) => {
  if (e.target === elUpdateModal) elUpdateModal.classList.add("hidden");
});

elBtnUpdCheck.addEventListener("click", async () => {
  bannerDismissedForVersion = null;
  await api.updaterCheck();
});

elBtnUpdDownload.addEventListener("click", async () => {
  await api.updaterDownload();
});

elBtnUpdInstall.addEventListener("click", () => {
  cancelAutoInstallCountdown();
  closeHostSession(true);
  closeViewerSession(true);
  api.updaterInstallNow();
});

document.getElementById("btn-upd-open-github").addEventListener("click", () => {
  api.updaterOpenReleases();
});

elRadioUpdNotify.addEventListener("change", async () => {
  if (elRadioUpdNotify.checked) {
    cancelAutoInstallCountdown();
    const st = await api.updaterSetMode("notify");
    renderUpdateState(st);
    showToast("Modo de actualización: Notificarme y elegir");
  }
});

elRadioUpdAuto.addEventListener("change", async () => {
  if (elRadioUpdAuto.checked) {
    bannerDismissedForVersion = null;
    const st = await api.updaterSetMode("auto");
    renderUpdateState(st);
    showToast("Modo de actualización: Automática 1 vez al día");
  }
});

elBtnBannerAction.addEventListener("click", async () => {
  if (!updateState) return;
  if (updateState.status === "downloaded") {
    cancelAutoInstallCountdown();
    closeHostSession(true);
    closeViewerSession(true);
    api.updaterInstallNow();
  } else if (updateState.status === "available") {
    elUpdateModal.classList.remove("hidden");
    await api.updaterDownload();
  }
});

elBtnBannerDismiss.addEventListener("click", () => {
  cancelAutoInstallCountdown();
  if (updateState?.latestVersion) {
    bannerDismissedForVersion = updateState.latestVersion;
  }
  elUpdateBanner.classList.add("hidden");
});

// ---------- Boot ----------
async function init() {
  sysInfo = await api.getSystemInfo();
  elDeviceSubtitle.textContent = `${sysInfo.hostname} · ${sysInfo.username} · v${sysInfo.version || "1.0.0"}`;
  elMyPin.textContent = myPin;

  serverUrl = localStorage.getItem("costamed.serverUrl") || sysInfo.defaultServerUrl || "ws://localhost:9000";
  elInputServerUrl.value = serverUrl;

  api.onUpdateStatus((state) => renderUpdateState(state));
  const initialUpdate = await api.updaterGetState();
  renderUpdateState(initialUpdate);

  await refreshLocalDisplays();
  connectSignaling();
}

init();
