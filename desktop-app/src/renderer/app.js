import { RemoteSession } from "./webrtc.js";
import { getNormalizedVideoCoords, isModifierVk, mapKeyEventToInput } from "./inputMapper.js";

const api = window.costamedAPI;

// DOM Elements
const elDashboardView = document.getElementById("dashboard-view");
const elSettingsView = document.getElementById("settings-view");
const elBtnOpenSettings = document.getElementById("btn-open-settings");
const elDeviceSubtitle = document.getElementById("device-subtitle");
const elServerDot = document.getElementById("server-status-dot");
const elServerText = document.getElementById("server-status-text");
const elMyId = document.getElementById("my-session-id");
const elMyIdExpiry = document.getElementById("my-id-expiry");
const elMyPin = document.getElementById("my-session-pin");
const elChkAutoPin = document.getElementById("chk-auto-pin");

const elConnectForm = document.getElementById("connect-form");
const elInputRemoteId = document.getElementById("input-remote-id");
const elSelectQuality = document.getElementById("select-quality");
const elBtnConnect = document.getElementById("btn-connect");
const elConnectFeedback = document.getElementById("connect-feedback");

// On-demand PIN Modal DOM Elements
const elPinModal = document.getElementById("pin-modal");
const elPinModalForm = document.getElementById("pin-modal-form");
const elPinPeerAvatar = document.getElementById("pin-peer-avatar");
const elPinPeerName = document.getElementById("pin-peer-name");
const elPinPeerId = document.getElementById("pin-peer-id");
const elInputModalPin = document.getElementById("input-modal-pin");
const elPinModalError = document.getElementById("pin-modal-error");
const elBtnPinSubmit = document.getElementById("btn-pin-submit");
const elBtnPinAskApproval = document.getElementById("btn-pin-ask-approval");

const elHostBanner = document.getElementById("host-active-banner");
const elHostPeerLabel = document.getElementById("host-peer-label");

const elIncomingModal = document.getElementById("incoming-modal");
const elIncomingAvatar = document.getElementById("incoming-peer-avatar");
const elIncomingName = document.getElementById("incoming-peer-name");
const elIncomingId = document.getElementById("incoming-peer-id");

const elViewerOverlay = document.getElementById("viewer-overlay");
const elViewerPeerTitle = document.getElementById("viewer-peer-title");
const elViewerMask = document.getElementById("viewer-connecting-mask");
const elViewerMaskText = document.getElementById("viewer-mask-text");
const elRemoteVideo = document.getElementById("remote-video");
const elViewerDisplayBar = document.getElementById("viewer-display-bar");
const elViewerQuality = document.getElementById("viewer-quality");
const elBtnViewerKbLock = document.getElementById("btn-viewer-kb-lock");
const elBtnViewerMute = document.getElementById("btn-viewer-mute");
const elMetricRtt = document.getElementById("metric-rtt");
const elMetricFps = document.getElementById("metric-fps");
const elMetricRes = document.getElementById("metric-res");
const elMetricCodec = document.getElementById("metric-codec");
const elToast = document.getElementById("toast");

// Update Center DOM Elements (integrated in Settings -> General + top notice banner)
const elUpdateBtnDot = document.getElementById("update-btn-dot");
const elUpdateBanner = document.getElementById("update-banner");
const elUpdateBannerTitle = document.getElementById("update-banner-title");
const elUpdateBannerSub = document.getElementById("update-banner-sub");
const elBtnBannerAction = document.getElementById("btn-banner-action");
const elBtnBannerDismiss = document.getElementById("btn-banner-dismiss");

const elUpdStatusText = document.getElementById("upd-status-text");
const elUpdProgressWrap = document.getElementById("upd-progress-wrap");
const elUpdProgressFill = document.getElementById("upd-progress-fill");
const elUpdProgressText = document.getElementById("upd-progress-text");
const elBtnUpdPrimary = document.getElementById("btn-upd-primary");

// Settings DOM Elements
const elSecIntAlways = document.getElementById("sec-int-always");
const elSecIntVisible = document.getElementById("sec-int-visible");
const elSecIntNever = document.getElementById("sec-int-never");
const elSecUnattended = document.getElementById("sec-unattended-enabled");
const elSecPwStatus = document.getElementById("sec-password-status");
const elBtnSecTogglePw = document.getElementById("btn-sec-toggle-pw");
const elBtnSecClearPw = document.getElementById("btn-sec-clear-pw");
const elSecPwEditor = document.getElementById("sec-pw-editor");
const elSecPwInput = document.getElementById("sec-pw-input");
const elSecPwConfirm = document.getElementById("sec-pw-confirm");
const elSecPwError = document.getElementById("sec-pw-error");
const elSecAllowInput = document.getElementById("sec-allow-input");
const elSecAllowShortcuts = document.getElementById("sec-allow-shortcuts");
const elSecLockDisconnect = document.getElementById("sec-lock-on-disconnect");
const elSecRegenIdDisconnect = document.getElementById("sec-regen-id-disconnect");
const elSecWhitelistEnabled = document.getElementById("sec-whitelist-enabled");
const elSecWhitelistControls = document.getElementById("sec-whitelist-controls");
const elSecWhitelistInput = document.getElementById("sec-whitelist-input");
const elSecWhitelistList = document.getElementById("sec-whitelist-list");
const elSecIdleEnabled = document.getElementById("sec-idle-enabled");
const elSecIdleMinutes = document.getElementById("sec-idle-minutes");
const elGenAutoStart = document.getElementById("gen-autostart");
const elGenAutoUpdate = document.getElementById("gen-auto-update");
const elGenAppVersion = document.getElementById("gen-app-version");

// Privacy Tab DOM Elements
const elPrivNameRandom = document.getElementById("priv-name-random");
const elPrivNameSystem = document.getElementById("priv-name-system");
const elPrivNameCustom = document.getElementById("priv-name-custom");
const elPrivRandomLabel = document.getElementById("priv-random-label");
const elPrivSystemLabel = document.getElementById("priv-system-label");
const elPrivCustomNameInput = document.getElementById("priv-custom-name-input");
const elBtnPrivSaveName = document.getElementById("btn-priv-save-name");
const elPrivAvatarNone = document.getElementById("priv-avatar-none");
const elPrivAvatarCustom = document.getElementById("priv-avatar-custom");
const elBtnPrivPickAvatar = document.getElementById("btn-priv-pick-avatar");
const elBtnPrivClearAvatar = document.getElementById("btn-priv-clear-avatar");
const elPrivAvatarPreview = document.getElementById("priv-avatar-preview");
const elPrivPreviewName = document.getElementById("priv-preview-name");

// Audio Tab DOM Elements
const elAudioTxOff = document.getElementById("audio-tx-off");
const elAudioTxSystem = document.getElementById("audio-tx-system");
const elAudioTxDevice = document.getElementById("audio-tx-device");
const elSelectAudioTx = document.getElementById("select-audio-tx-device");
const elAudioRxOff = document.getElementById("audio-rx-off");
const elAudioRxDefault = document.getElementById("audio-rx-default");
const elAudioRxDevice = document.getElementById("audio-rx-device");
const elSelectAudioRx = document.getElementById("select-audio-rx-device");
const elInputAudioVolume = document.getElementById("input-audio-volume");
const elAudioVolumeLabel = document.getElementById("audio-volume-label");

// Application State
let sysInfo = { hostname: "Equipo Windows", username: "Usuario", defaultServerUrl: "ws://localhost:9000" };
let serverUrl = "";
let ws = null;
let reconnectTimer = null;
let myId = "";
let myFormattedId = "";
let weeklyIdState = null;
let weeklyIdCheckTimer = null;
let myPin = generatePin();
let localDisplays = [];
let activeHostSourceId = null;
let dynamicIceServers = null;
let reconnectAttempts = 0;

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
let installOnDownloadComplete = false;

// Security, Privacy & Audio State + Host Idle Monitor
let securitySettings = null;
let profileSettings = null;
let audioSettings = loadAudioSettings();
let viewerSessionMuted = false;
let viewerKeyboardCapture = true;
let hostAutoMinimized = false;
let hostIdleTimer = null;
let lastRemoteActivityAt = 0;

function loadAudioSettings() {
  try {
    const raw = localStorage.getItem("costamed.audioSettings");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transmitMode: ["off", "system", "device"].includes(parsed.transmitMode) ? parsed.transmitMode : "system",
        transmitDeviceId: String(parsed.transmitDeviceId || ""),
        playbackMode: ["off", "default", "device"].includes(parsed.playbackMode) ? parsed.playbackMode : "default",
        playbackDeviceId: String(parsed.playbackDeviceId || ""),
        volume: Math.max(0, Math.min(100, Number(parsed.volume ?? 100))),
      };
    }
  } catch {
    // ignore
  }
  return {
    transmitMode: "system",
    transmitDeviceId: "",
    playbackMode: "default",
    playbackDeviceId: "",
    volume: 100,
  };
}

function saveAudioSettings() {
  try {
    localStorage.setItem("costamed.audioSettings", JSON.stringify(audioSettings));
  } catch {
    // ignore
  }
  api.setAudioLoopback(audioSettings.transmitMode === "system");
}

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

// ---------- Displays (Automatic Detection) ----------
async function detectLocalDisplaysAndSelectPrimary() {
  localDisplays = await api.getDisplays();
  if (!localDisplays.length) return;

  const current = localDisplays.find((d) => d.sourceId === activeHostSourceId);
  const chosen = current || localDisplays.find((d) => d.isPrimary) || localDisplays[0];
  activeHostSourceId = chosen.sourceId;
  await api.selectCaptureSource(chosen.sourceId, chosen.displayId);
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

  ws.onopen = async () => {
    reconnectAttempts = 0;
    setServerStatus("online", "En línea");
    weeklyIdState = await api.weeklyIdGet();
    sendSignal({
      type: "register",
      deviceName: profileSettings?.displayName || `${sysInfo.hostname} (${sysInfo.username})`,
      avatar: profileSettings?.avatarDataUrl || "",
      preferredId: weeklyIdState?.id || "",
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
        if (Array.isArray(msg.iceServers) && msg.iceServers.length) {
          dynamicIceServers = msg.iceServers;
        }
        elMyId.textContent = myFormattedId;
        api.setSessionId(myFormattedId);
        weeklyIdState = await api.weeklyIdSave(myId, Boolean(msg.rotated));
        renderWeeklyIdExpiry();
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
    reconnectAttempts += 1;
    elMyId.textContent = "--- --- ---";
    api.setSessionId("");
    if (reconnectAttempts <= 3 && serverUrl.includes("onrender.com")) {
      setServerStatus("", "Despertando servidor...");
    } else {
      setServerStatus("offline", "Desconectado — reintentando...");
    }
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

  const manualApprovalRequested = Boolean(msg.requestApproval) || msg.pin === "__MANUAL__";

  const decision = await api.securityEvaluateIncoming({
    fromId: msg.fromId,
    fromName: msg.fromName,
    pin: msg.pin,
    manualApprovalRequested,
    tempPinEnabled: elChkAutoPin.checked,
    tempPin: myPin,
  });

  if (decision.action === "reject") {
    sendSignal({
      type: "connect-response",
      targetId: msg.fromId,
      accepted: false,
      reason: decision.reason || "Conexión rechazada por las políticas de seguridad del equipo.",
    });
    return;
  }

  if (decision.action === "accept") {
    await acceptIncomingConnection(msg);
    showToast(`Conexión aceptada (${decision.via || "PIN"}) de ${msg.fromName}`);
    return;
  }

  if (decision.action === "pin-required") {
    sendSignal({
      type: "connect-response",
      targetId: msg.fromId,
      accepted: false,
      status: "pin-required",
      canAskApproval: Boolean(decision.canAskApproval),
      reason: "PIN_REQUIRED",
    });
    return;
  }

  if (decision.action === "pin-invalid") {
    sendSignal({
      type: "connect-response",
      targetId: msg.fromId,
      accepted: false,
      status: "pin-invalid",
      reason: "PIN_INVALID",
    });
    return;
  }

  // Prompt host manually: restore window from tray & display Accept / Reject dialog
  pendingIncoming = msg;
  const callerName = msg.fromName || "Usuario Costamed Remote";
  renderAvatarInto(elIncomingAvatar, msg.fromAvatar || "", callerName);
  elIncomingName.textContent = callerName;
  elIncomingId.textContent = `ID: ${msg.fromFormattedId || formatId(msg.fromId)}`;
  elIncomingModal.classList.remove("hidden");
  await api.showWindow();
}

async function acceptIncomingConnection(req) {
  pendingIncoming = null;
  elIncomingModal.classList.add("hidden");

  await detectLocalDisplaysAndSelectPrimary();

  hostAutoMinimized = false;
  hostSession = new RemoteSession({
    role: "host",
    peerId: req.fromId,
    iceServers: dynamicIceServers,
    sendSignal,
    onStateChange: (state) => {
      if (state === "connected" && !hostAutoMinimized) {
        hostAutoMinimized = true;
        // Minimize Host window automatically once P2P is connected so remote desktop is unobstructed
        setTimeout(() => {
          if (hostSession && !viewerSession) {
            api.minimizeWindow();
          }
        }, 250);
      } else if (state === "failed" || state === "closed" || state === "disconnected") {
        closeHostSession(false);
      }
    },
    onControlMessage: async (msg) => {
      if (msg.type === "channel-open") {
        // Auto-detect all displays and send list to viewer (shows switcher toolbar only if > 1 screen)
        const displays = await api.getDisplays();
        localDisplays = displays;
        const active = displays.find((d) => d.sourceId === activeHostSourceId) || displays.find((d) => d.isPrimary) || displays[0];
        if (active) activeHostSourceId = active.sourceId;

        hostSession?.sendReliable({
          t: "displays",
          displays: displays.map((d, idx) => ({
            sourceId: d.sourceId,
            displayId: d.displayId,
            index: idx + 1,
            name: d.name,
            width: d.width,
            height: d.height,
          })),
          activeSourceId: activeHostSourceId,
        });
        return;
      }

      if (msg.t === "switch-display" && msg.sourceId) {
        const displays = await api.getDisplays();
        localDisplays = displays;
        const match = displays.find((d) => d.sourceId === msg.sourceId);
        if (match) {
          activeHostSourceId = match.sourceId;
          await api.selectCaptureSource(match.sourceId, match.displayId);
          await hostSession?.captureAndAttachScreen(msg.preset || "low-latency");
          hostSession?.sendReliable({
            t: "active-display",
            activeSourceId: activeHostSourceId,
          });
        }
        return;
      }

      if (msg.t === "set-quality" && msg.preset) {
        await hostSession?.applyEncodingPreset(msg.preset);
        return;
      }

      // Track remote activity for automatic idle disconnection
      lastRemoteActivityAt = Date.now();

      // Inject native Win32 mouse/keyboard input (Main process also enforces security permissions)
      api.injectInput(msg);
    },
  });

  try {
    await api.setAudioLoopback(audioSettings.transmitMode === "system");
    await hostSession.startAsHost("low-latency", audioSettings);
    startHostIdleMonitor();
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

function startHostIdleMonitor() {
  stopHostIdleMonitor();
  lastRemoteActivityAt = Date.now();
  hostIdleTimer = setInterval(() => {
    if (!hostSession || !securitySettings?.idleDisconnectEnabled) return;
    const limitMs = Math.max(1, Number(securitySettings.idleDisconnectMinutes) || 10) * 60_000;
    if (Date.now() - lastRemoteActivityAt >= limitMs) {
      closeHostSession(true, "Sesión cerrada automáticamente por inactividad.");
      showToast("Sesión remota cerrada por inactividad");
    }
  }, 10_000);
}

function stopHostIdleMonitor() {
  if (hostIdleTimer) {
    clearInterval(hostIdleTimer);
    hostIdleTimer = null;
  }
}

function closeHostSession(notifyPeer = true, customReason = "El anfitrión finalizó la sesión.") {
  stopHostIdleMonitor();
  if (!hostSession) return;
  const peerId = hostSession.peerId;
  hostSession.close();
  hostSession = null;
  elHostBanner.classList.add("hidden");
  if (notifyPeer) {
    sendSignal({
      type: "session-end",
      targetId: peerId,
      reason: customReason,
    });
  }

  // Post-session security actions configured in Settings -> Security
  if (securitySettings?.regenerateIdOnDisconnect && ws && ws.readyState === WebSocket.OPEN) {
    sendSignal({ type: "regenerate-id" });
  }
  if (securitySettings?.lockWindowsOnDisconnect) {
    api.securityLockWindows();
  }

  maybeStartAutoInstallCountdown();
}

// ---------- Viewer Flow ----------
function openPinModal(peerId, peerName, peerAvatar = "", canAskApproval = true) {
  const display = peerName || "Equipo remoto";
  renderAvatarInto(elPinPeerAvatar, peerAvatar, display);
  elPinPeerName.textContent = display;
  elPinPeerId.textContent = `ID: ${formatId(peerId)}`;
  elInputModalPin.value = "";
  elPinModalError.classList.add("hidden");
  elBtnPinSubmit.disabled = false;
  elBtnPinAskApproval.classList.toggle("hidden", !canAskApproval);
  elPinModal.classList.remove("hidden");
  setTimeout(() => elInputModalPin.focus(), 30);
}

function closePinModal() {
  elPinModal.classList.add("hidden");
  elPinModalError.classList.add("hidden");
  elInputModalPin.value = "";
  elBtnPinSubmit.disabled = false;
}

async function handleConnectResponse(msg) {
  if (!pendingOutboundTarget || pendingOutboundTarget !== msg.fromId) return;

  // Host has a temporary PIN enabled -> prompt viewer for PIN on demand
  if (msg.status === "pin-required" || msg.reason === "PIN_REQUIRED") {
    elBtnConnect.disabled = false;
    setFeedback("", "info");
    openPinModal(msg.fromId, msg.fromName, msg.fromAvatar || "", msg.canAskApproval !== false);
    return;
  }

  if (msg.status === "pin-invalid" || msg.reason === "PIN_INVALID") {
    elBtnConnect.disabled = false;
    elBtnPinSubmit.disabled = false;
    elPinModalError.textContent = "PIN incorrecto. Intenta de nuevo o pide permiso al usuario.";
    elPinModalError.classList.remove("hidden");
    elInputModalPin.select();
    return;
  }

  if (!msg.accepted) {
    closePinModal();
    pendingOutboundTarget = null;
    elBtnConnect.disabled = false;
    setFeedback(msg.reason || "El usuario remoto rechazó la solicitud.", "error");
    return;
  }

  closePinModal();
  setFeedback("", "info");
  elBtnConnect.disabled = false;
  pendingOutboundTarget = null;

  openViewerOverlay(msg.fromId, msg.fromName || formatId(msg.fromId));

  const preset = elSelectQuality.value;
  elViewerQuality.value = preset;

  viewerSession = new RemoteSession({
    role: "viewer",
    peerId: msg.fromId,
    iceServers: dynamicIceServers,
    sendSignal,
    onRemoteStream: (stream) => {
      if (elRemoteVideo.srcObject !== stream) {
        elRemoteVideo.srcObject = stream;
      }
      applyViewerAudioOutput();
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
      } else if (data.t === "active-display" && data.activeSourceId) {
        setActiveRemoteDisplayButton(data.activeSourceId);
      }
    },
    onStats: (stats) => {
      updateTelemetryHud(stats);
    },
  });

  await viewerSession.prepareViewer();
}

function updateViewerKbLockButton() {
  if (!elBtnViewerKbLock) return;
  elBtnViewerKbLock.classList.toggle("active", viewerKeyboardCapture);
  elBtnViewerKbLock.title = viewerKeyboardCapture
    ? "Atajos de Windows capturados (Win+R, Alt+Tab van solo al equipo remoto). Clic para pausar."
    : "Captura de atajos pausada. Clic para activar (Win+R, Alt+Tab).";
}

function openViewerOverlay(peerId, peerName) {
  viewerSessionMuted = audioSettings.playbackMode === "off";
  viewerKeyboardCapture = true;
  updateViewerMuteButton();
  updateViewerKbLockButton();
  elViewerPeerTitle.textContent = `${peerName} · ${formatId(peerId)}`;
  elViewerMaskText.textContent = "Estableciendo enlace P2P de baja latencia...";
  elViewerMask.classList.remove("hidden");
  elViewerDisplayBar.classList.add("hidden");
  elViewerDisplayBar.innerHTML = "";
  elViewerOverlay.classList.remove("hidden");
  api.setViewerKeyboardHook(true);
}

function setActiveRemoteDisplayButton(sourceId) {
  elViewerDisplayBar.querySelectorAll(".display-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.sourceId === sourceId);
  });
}

function populateRemoteDisplays(displays, activeSourceId) {
  elViewerDisplayBar.innerHTML = "";
  // Only show monitor switcher toolbar when remote PC has more than 1 screen
  if (displays.length <= 1) {
    elViewerDisplayBar.classList.add("hidden");
    return;
  }

  displays.forEach((d, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "display-btn" + (d.sourceId === activeSourceId ? " active" : "");
    btn.dataset.sourceId = d.sourceId;
    btn.textContent = `Pantalla ${idx + 1}`;
    btn.title = `${d.name} (${d.width}×${d.height})`;
    btn.addEventListener("click", () => {
      setActiveRemoteDisplayButton(d.sourceId);
      viewerSession?.sendReliable({
        t: "switch-display",
        sourceId: d.sourceId,
        preset: elViewerQuality.value,
      });
      elRemoteVideo.focus();
    });
    elViewerDisplayBar.appendChild(btn);
  });

  elViewerDisplayBar.classList.remove("hidden");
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
  api.setViewerKeyboardHook(false);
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
  if (viewerKeyboardCapture) api.setViewerKeyboardHook(true);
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

elChkAutoPin.addEventListener("change", () => {
  localStorage.setItem("costamed.pinEnabled", elChkAutoPin.checked ? "1" : "0");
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
  setFeedback(`Conectando con ${formatId(targetId)}...`, "info");

  sendSignal({
    type: "connect-request",
    targetId,
    pin: "",
  });
});

elPinModalForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!pendingOutboundTarget) return;
  const pin = elInputModalPin.value.trim();
  if (!pin) {
    elPinModalError.textContent = "Ingresa el PIN o contraseña, o pulsa 'Pedir permiso sin PIN'.";
    elPinModalError.classList.remove("hidden");
    return;
  }
  elPinModalError.classList.add("hidden");
  elBtnPinSubmit.disabled = true;
  sendSignal({
    type: "connect-request",
    targetId: pendingOutboundTarget,
    pin,
  });
});

document.getElementById("btn-pin-ask-approval").addEventListener("click", () => {
  if (!pendingOutboundTarget) return;
  const targetId = pendingOutboundTarget;
  closePinModal();
  elBtnConnect.disabled = true;
  setFeedback(`Esperando aceptación del equipo ${formatId(targetId)}...`, "info");
  sendSignal({
    type: "connect-request",
    targetId,
    pin: "__MANUAL__",
    requestApproval: true,
  });
});

const cancelPinFlow = () => {
  closePinModal();
  pendingOutboundTarget = null;
  elBtnConnect.disabled = false;
  setFeedback("", "info");
};

document.getElementById("btn-pin-cancel").addEventListener("click", cancelPinFlow);
document.getElementById("btn-close-pin-modal").addEventListener("click", cancelPinFlow);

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

elBtnViewerKbLock.addEventListener("click", () => {
  viewerKeyboardCapture = !viewerKeyboardCapture;
  updateViewerKbLockButton();
  api.setViewerKeyboardHook(Boolean(viewerSession && viewerKeyboardCapture));
  elRemoteVideo.focus();
  showToast(
    viewerKeyboardCapture
      ? "Atajos de Windows (Win+R, Alt+Tab) dirigidos al equipo remoto"
      : "Captura de atajos del sistema pausada"
  );
});

elBtnViewerMute.addEventListener("click", () => {
  viewerSessionMuted = !viewerSessionMuted;
  applyViewerAudioOutput();
  elRemoteVideo.focus();
});

document.getElementById("btn-viewer-fullscreen").addEventListener("click", async () => {
  await api.toggleFullscreen();
  elRemoteVideo.focus();
});

elViewerQuality.addEventListener("change", () => {
  viewerSession?.sendReliable({ t: "set-quality", preset: elViewerQuality.value });
  elRemoteVideo.focus();
});

document.querySelectorAll("[data-combo]").forEach((btn) => {
  btn.addEventListener("click", () => {
    viewerSession?.sendReliable({ t: "combo", name: btn.dataset.combo });
    elRemoteVideo.focus();
  });
});

function renderWeeklyIdExpiry() {
  if (!elMyIdExpiry) return;
  if (!weeklyIdState || !weeklyIdState.expiresAt) {
    elMyIdExpiry.textContent = "Renovación semanal";
    return;
  }
  try {
    const expDate = new Date(weeklyIdState.expiresAt);
    const label = expDate.toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
    elMyIdExpiry.textContent = `Cambia el ${label}`;
  } catch {
    elMyIdExpiry.textContent = "Renovación semanal";
  }
}

function startWeeklyIdRotationMonitor() {
  if (weeklyIdCheckTimer) clearInterval(weeklyIdCheckTimer);
  // Check every hour so 24/7 workstations rotate their ID automatically once a week when idle
  weeklyIdCheckTimer = setInterval(async () => {
    if (isRemoteSessionActive()) return;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const st = await api.weeklyIdGet();
    if (st?.expired) {
      sendSignal({ type: "regenerate-id" });
    }
  }, 60 * 60 * 1000);
}

// ---------- Update Center (Integrated in Settings -> General) ----------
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

function triggerCleanInstallNow() {
  cancelAutoInstallCountdown();
  installOnDownloadComplete = false;
  closeHostSession(true);
  closeViewerSession(true);
  api.updaterInstallNow();
}

function maybeStartAutoInstallCountdown() {
  if (!updateState || updateState.status !== "downloaded") return;
  if (updateState.mode !== "auto" || !updateState.isPackaged) return;
  if (isRemoteSessionActive()) return;
  if (bannerDismissedForVersion === updateState.latestVersion) return;
  if (autoInstallCountdownTimer) return;

  autoInstallSecondsLeft = 10;
  elUpdateBanner.classList.remove("hidden");
  elBtnBannerAction.textContent = "Instalar ya";
  elBtnBannerDismiss.textContent = "Posponer";

  const tick = () => {
    if (isRemoteSessionActive()) {
      cancelAutoInstallCountdown();
      renderUpdateState(updateState);
      return;
    }
    elUpdateBannerTitle.textContent = `Actualización v${updateState.latestVersion} lista.`;
    elUpdateBannerSub.textContent = `Se cerrará e instalará en ${autoInstallSecondsLeft}s.`;
    if (autoInstallSecondsLeft <= 0) {
      triggerCleanInstallNow();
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

  if (elGenAppVersion) {
    elGenAppVersion.textContent = `Costamed Remote v${state.currentVersion || "1.0.4"}`;
  }
  if (elGenAutoUpdate) elGenAutoUpdate.checked = state.mode === "auto";

  elUpdProgressWrap.classList.add("hidden");
  elBtnUpdPrimary.disabled = false;
  elBtnUpdPrimary.className = "btn btn-secondary btn-sm";
  elUpdateBtnDot.classList.add("hidden");

  switch (state.status) {
    case "checking":
      elUpdStatusText.textContent = "Buscando actualizaciones...";
      elBtnUpdPrimary.textContent = "Revisando...";
      elBtnUpdPrimary.disabled = true;
      break;

    case "available":
      elUpdateBtnDot.classList.remove("hidden");
      elUpdStatusText.textContent = `Nueva versión disponible: v${state.latestVersion}. La app se cerrará durante la instalación y volverá a abrir sola.`;
      elBtnUpdPrimary.textContent = `Instalar v${state.latestVersion}`;
      elBtnUpdPrimary.className = "btn btn-primary btn-sm";

      if (bannerDismissedForVersion !== state.latestVersion) {
        elUpdateBannerTitle.textContent = `Nueva versión disponible (v${state.latestVersion})`;
        elUpdateBannerSub.textContent = "";
        elBtnBannerAction.textContent = "Instalar";
        elBtnBannerDismiss.textContent = "Después";
        elUpdateBanner.classList.remove("hidden");
      }
      break;

    case "downloading":
      elUpdateBtnDot.classList.remove("hidden");
      elUpdStatusText.textContent = `Descargando v${state.latestVersion}...`;
      elUpdProgressWrap.classList.remove("hidden");
      elUpdProgressFill.style.width = `${state.progress}%`;
      elUpdProgressText.textContent = `${state.progress}%`;
      elBtnUpdPrimary.textContent = `Descargando (${state.progress}%)`;
      elBtnUpdPrimary.disabled = true;
      break;

    case "downloaded":
      elUpdateBtnDot.classList.remove("hidden");
      elUpdStatusText.textContent = `Versión v${state.latestVersion} lista. Al instalar, la app se cerrará y volverá a abrir actualizada.`;
      elUpdProgressWrap.classList.remove("hidden");
      elUpdProgressFill.style.width = "100%";
      elUpdProgressText.textContent = "100%";
      elBtnUpdPrimary.textContent = `Instalar v${state.latestVersion}`;
      elBtnUpdPrimary.className = "btn btn-primary btn-sm";

      // If the user explicitly clicked Install, proceed immediately
      if (installOnDownloadComplete) {
        triggerCleanInstallNow();
        return;
      }

      if (state.mode === "auto" && state.isPackaged) {
        if (isRemoteSessionActive()) {
          elUpdateBannerTitle.textContent = `Actualización v${state.latestVersion} lista.`;
          elUpdateBannerSub.textContent = "Se instalará al terminar la sesión actual.";
          elBtnBannerAction.textContent = "Instalar ya";
          elBtnBannerDismiss.textContent = "Posponer";
          elUpdateBanner.classList.remove("hidden");
        } else {
          maybeStartAutoInstallCountdown();
        }
      } else if (bannerDismissedForVersion !== state.latestVersion) {
        elUpdateBannerTitle.textContent = `Actualización v${state.latestVersion} lista para instalar`;
        elUpdateBannerSub.textContent = "";
        elBtnBannerAction.textContent = "Instalar ahora";
        elBtnBannerDismiss.textContent = "Después";
        elUpdateBanner.classList.remove("hidden");
      }
      break;

    case "not-available":
      elUpdStatusText.textContent = "Tienes la versión más reciente.";
      elBtnUpdPrimary.textContent = "Revisar actualizaciones";
      elUpdateBanner.classList.add("hidden");
      break;

    case "error":
      installOnDownloadComplete = false;
      elUpdStatusText.textContent = state.error || "No se pudo comprobar actualizaciones.";
      elBtnUpdPrimary.textContent = "Reintentar";
      break;

    default:
      elUpdStatusText.textContent = "Compatible con Windows 10 y Windows 11.";
      elBtnUpdPrimary.textContent = "Revisar actualizaciones";
      break;
  }
}

async function handlePrimaryUpdateAction() {
  if (!updateState) {
    await api.updaterCheck();
    return;
  }

  if (updateState.status === "downloaded") {
    triggerCleanInstallNow();
    return;
  }

  if (updateState.status === "available") {
    if (updateState.isPackaged) {
      installOnDownloadComplete = true;
    }
    await api.updaterDownload();
    return;
  }

  bannerDismissedForVersion = null;
  await api.updaterCheck();
}

elBtnUpdPrimary.addEventListener("click", handlePrimaryUpdateAction);

elBtnBannerAction.addEventListener("click", async () => {
  await handlePrimaryUpdateAction();
});

elBtnBannerDismiss.addEventListener("click", () => {
  cancelAutoInstallCountdown();
  if (updateState?.latestVersion) {
    bannerDismissedForVersion = updateState.latestVersion;
  }
  elUpdateBanner.classList.add("hidden");
});

// ---------- Settings View (Seguridad & General) ----------
function toggleSettingsView(forceState) {
  const show = typeof forceState === "boolean" ? forceState : elSettingsView.classList.contains("hidden");
  elSettingsView.classList.toggle("hidden", !show);
  elDashboardView.classList.toggle("hidden", show);
  elBtnOpenSettings.classList.toggle("active", show);
}

function switchSettingsTab(tabName) {
  document.querySelectorAll(".settings-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.getElementById("tab-security").classList.toggle("hidden", tabName !== "security");
  document.getElementById("tab-privacy").classList.toggle("hidden", tabName !== "privacy");
  document.getElementById("tab-audio").classList.toggle("hidden", tabName !== "audio");
  document.getElementById("tab-general").classList.toggle("hidden", tabName !== "general");
  if (tabName === "audio") {
    refreshAudioDeviceLists();
  }
}

function getInitials(name) {
  const clean = String(name || "U").trim();
  const parts = clean.split(/[\s.-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function renderAvatarInto(container, avatarDataUrl, name) {
  if (!container) return;
  container.innerHTML = "";
  if (avatarDataUrl && avatarDataUrl.startsWith("data:image/")) {
    const img = document.createElement("img");
    img.src = avatarDataUrl;
    img.alt = name || "Perfil";
    container.appendChild(img);
  } else {
    container.textContent = getInitials(name);
  }
}

function syncProfileWithServerAndHeader() {
  if (!profileSettings) return;
  elDeviceSubtitle.textContent = `${profileSettings.displayName} · v${sysInfo.version || "1.0.3"}`;
  sendSignal({
    type: "update-profile",
    deviceName: profileSettings.displayName,
    avatar: profileSettings.avatarDataUrl || "",
  });
}

function renderProfileSettings(prof) {
  if (!prof) return;
  profileSettings = prof;

  elPrivRandomLabel.textContent = prof.randomName;
  elPrivSystemLabel.textContent = prof.systemName;
  elPrivCustomNameInput.value = prof.customName || "";

  elPrivNameRandom.checked = prof.nameMode === "random";
  elPrivNameSystem.checked = prof.nameMode === "system";
  elPrivNameCustom.checked = prof.nameMode === "custom";

  const isCustomName = prof.nameMode === "custom";
  elPrivCustomNameInput.disabled = !isCustomName;
  elBtnPrivSaveName.disabled = !isCustomName;

  elPrivAvatarNone.checked = prof.avatarMode !== "custom";
  elPrivAvatarCustom.checked = prof.avatarMode === "custom";
  elBtnPrivClearAvatar.classList.toggle("hidden", !prof.customAvatarDataUrl);

  renderAvatarInto(elPrivAvatarPreview, prof.avatarDataUrl, prof.displayName);
  elPrivPreviewName.textContent = prof.displayName;
}

function renderSecuritySettings(cfg) {
  if (!cfg) return;
  securitySettings = cfg;

  elSecIntAlways.checked = cfg.interactiveAccess === "always";
  elSecIntVisible.checked = cfg.interactiveAccess === "visible-only";
  elSecIntNever.checked = cfg.interactiveAccess === "never";

  elSecUnattended.checked = Boolean(cfg.unattendedEnabled);
  elSecPwStatus.textContent = cfg.hasUnattendedPassword
    ? "Contraseña configurada (cifrada localmente)"
    : "Sin contraseña configurada";
  elBtnSecTogglePw.textContent = cfg.hasUnattendedPassword ? "Cambiar contraseña" : "Establecer contraseña";
  elBtnSecClearPw.classList.toggle("hidden", !cfg.hasUnattendedPassword);

  elSecAllowInput.checked = Boolean(cfg.allowInputControl);
  elSecAllowShortcuts.checked = Boolean(cfg.allowSystemShortcuts);
  elSecAllowShortcuts.disabled = !cfg.allowInputControl;
  elSecLockDisconnect.checked = Boolean(cfg.lockWindowsOnDisconnect);
  elSecRegenIdDisconnect.checked = Boolean(cfg.regenerateIdOnDisconnect);

  elSecWhitelistEnabled.checked = Boolean(cfg.whitelistEnabled);
  elSecWhitelistControls.classList.toggle("disabled", !cfg.whitelistEnabled);
  renderWhitelistItems(cfg.whitelistEntries || []);

  elSecIdleEnabled.checked = Boolean(cfg.idleDisconnectEnabled);
  elSecIdleMinutes.value = String(cfg.idleDisconnectMinutes || 10);
  elSecIdleMinutes.disabled = !cfg.idleDisconnectEnabled;
}

function renderWhitelistItems(entries) {
  elSecWhitelistList.innerHTML = "";
  if (!entries.length) {
    const empty = document.createElement("li");
    empty.className = "whitelist-empty";
    empty.textContent = "No hay equipos agregados en la lista.";
    elSecWhitelistList.appendChild(empty);
    return;
  }

  entries.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "whitelist-item";

    const span = document.createElement("span");
    span.textContent = entry;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "link-btn";
    delBtn.textContent = "Quitar";
    delBtn.addEventListener("click", async () => {
      const next = (securitySettings?.whitelistEntries || []).filter((x) => x !== entry);
      const updated = await api.securityUpdate({ whitelistEntries: next });
      renderSecuritySettings(updated);
    });

    li.appendChild(span);
    li.appendChild(delBtn);
    elSecWhitelistList.appendChild(li);
  });
}

elBtnOpenSettings.addEventListener("click", async () => {
  const opening = elSettingsView.classList.contains("hidden");
  if (opening) {
    const [cfg, prof] = await Promise.all([api.securityGet(), api.profileGet()]);
    renderSecuritySettings(cfg);
    renderProfileSettings(prof);
    renderAudioSettings();
    refreshAudioDeviceLists();
  }
  toggleSettingsView(opening);
});

document.getElementById("btn-settings-back").addEventListener("click", () => {
  toggleSettingsView(false);
});

document.querySelectorAll(".settings-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchSettingsTab(btn.dataset.tab));
});

[elSecIntAlways, elSecIntVisible, elSecIntNever].forEach((radio) => {
  radio.addEventListener("change", async () => {
    if (!radio.checked) return;
    const updated = await api.securityUpdate({ interactiveAccess: radio.value });
    renderSecuritySettings(updated);
  });
});

elSecUnattended.addEventListener("change", async () => {
  if (elSecUnattended.checked && !securitySettings?.hasUnattendedPassword) {
    // Open password editor so user sets a password before enabling
    elSecUnattended.checked = false;
    elSecPwEditor.classList.remove("hidden");
    elSecPwInput.focus();
    return;
  }
  const updated = await api.securityUpdate({ unattendedEnabled: elSecUnattended.checked });
  renderSecuritySettings(updated);
});

elBtnSecTogglePw.addEventListener("click", () => {
  elSecPwError.classList.add("hidden");
  elSecPwInput.value = "";
  elSecPwConfirm.value = "";
  elSecPwEditor.classList.toggle("hidden");
  if (!elSecPwEditor.classList.contains("hidden")) elSecPwInput.focus();
});

document.getElementById("btn-sec-cancel-pw").addEventListener("click", () => {
  elSecPwEditor.classList.add("hidden");
  elSecPwError.classList.add("hidden");
});

document.getElementById("btn-sec-save-pw").addEventListener("click", async () => {
  const p1 = elSecPwInput.value.trim();
  const p2 = elSecPwConfirm.value.trim();
  if (p1.length < 4) {
    elSecPwError.textContent = "La contraseña debe tener al menos 4 caracteres.";
    elSecPwError.classList.remove("hidden");
    return;
  }
  if (p1 !== p2) {
    elSecPwError.textContent = "Las contraseñas no coinciden.";
    elSecPwError.classList.remove("hidden");
    return;
  }
  try {
    const updated = await api.securitySetPassword(p1);
    renderSecuritySettings(updated);
    elSecPwEditor.classList.add("hidden");
    elSecPwError.classList.add("hidden");
    showToast("Contraseña de acceso no vigilado guardada");
  } catch (err) {
    elSecPwError.textContent = err?.message || "No se pudo guardar la contraseña.";
    elSecPwError.classList.remove("hidden");
  }
});

elBtnSecClearPw.addEventListener("click", async () => {
  const updated = await api.securityClearPassword();
  renderSecuritySettings(updated);
  elSecPwEditor.classList.add("hidden");
  showToast("Contraseña eliminada");
});

elSecAllowInput.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ allowInputControl: elSecAllowInput.checked });
  renderSecuritySettings(updated);
});

elSecAllowShortcuts.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ allowSystemShortcuts: elSecAllowShortcuts.checked });
  renderSecuritySettings(updated);
});

elSecLockDisconnect.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ lockWindowsOnDisconnect: elSecLockDisconnect.checked });
  renderSecuritySettings(updated);
});

elSecRegenIdDisconnect.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ regenerateIdOnDisconnect: elSecRegenIdDisconnect.checked });
  renderSecuritySettings(updated);
});

elSecWhitelistEnabled.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ whitelistEnabled: elSecWhitelistEnabled.checked });
  renderSecuritySettings(updated);
});

async function addWhitelistEntry() {
  const val = elSecWhitelistInput.value.trim();
  if (!val) return;
  const next = [...(securitySettings?.whitelistEntries || []), val];
  const updated = await api.securityUpdate({ whitelistEntries: next });
  elSecWhitelistInput.value = "";
  renderSecuritySettings(updated);
}

document.getElementById("btn-sec-whitelist-add").addEventListener("click", addWhitelistEntry);
elSecWhitelistInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addWhitelistEntry();
  }
});

elSecIdleEnabled.addEventListener("change", async () => {
  const updated = await api.securityUpdate({ idleDisconnectEnabled: elSecIdleEnabled.checked });
  renderSecuritySettings(updated);
});

document.getElementById("btn-sec-idle-apply").addEventListener("click", async () => {
  const mins = Math.max(1, Math.min(240, Math.round(Number(elSecIdleMinutes.value) || 10)));
  const updated = await api.securityUpdate({ idleDisconnectMinutes: mins });
  renderSecuritySettings(updated);
  showToast(`Límite de inactividad: ${mins} min`);
});

elGenAutoStart.addEventListener("change", async () => {
  const actual = await api.setAutoStart(elGenAutoStart.checked);
  elGenAutoStart.checked = actual;
  showToast(actual ? "Inicio automático con Windows activado" : "Inicio automático desactivado");
});

elGenAutoUpdate.addEventListener("change", async () => {
  const mode = elGenAutoUpdate.checked ? "auto" : "notify";
  if (mode === "notify") cancelAutoInstallCountdown();
  else bannerDismissedForVersion = null;
  const st = await api.updaterSetMode(mode);
  renderUpdateState(st);
});

// Privacy Tab Event Wiring
[elPrivNameRandom, elPrivNameSystem, elPrivNameCustom].forEach((radio) => {
  radio.addEventListener("change", async () => {
    if (!radio.checked) return;
    const updated = await api.profileUpdate({ nameMode: radio.value });
    renderProfileSettings(updated);
    syncProfileWithServerAndHeader();
    if (radio.value === "custom") {
      elPrivCustomNameInput.focus();
    }
  });
});

document.getElementById("btn-priv-regen-name").addEventListener("click", async () => {
  const updated = await api.profileUpdate({ nameMode: "random", regenerateRandom: true });
  renderProfileSettings(updated);
  syncProfileWithServerAndHeader();
  showToast(`Nuevo nombre: ${updated.displayName}`);
});

async function saveCustomDisplayName() {
  const val = elPrivCustomNameInput.value.trim();
  if (!val) {
    showToast("Escribe un nombre personalizado");
    return;
  }
  const updated = await api.profileUpdate({ nameMode: "custom", customName: val });
  renderProfileSettings(updated);
  syncProfileWithServerAndHeader();
  showToast("Nombre guardado");
}

elBtnPrivSaveName.addEventListener("click", saveCustomDisplayName);
elPrivCustomNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    saveCustomDisplayName();
  }
});

elPrivAvatarNone.addEventListener("change", async () => {
  if (!elPrivAvatarNone.checked) return;
  const updated = await api.profileUpdate({ avatarMode: "none" });
  renderProfileSettings(updated);
  syncProfileWithServerAndHeader();
});

elPrivAvatarCustom.addEventListener("change", async () => {
  if (!elPrivAvatarCustom.checked) return;
  if (!profileSettings?.customAvatarDataUrl) {
    await pickProfileAvatar();
    return;
  }
  const updated = await api.profileUpdate({ avatarMode: "custom" });
  renderProfileSettings(updated);
  syncProfileWithServerAndHeader();
});

async function pickProfileAvatar() {
  try {
    const res = await api.profilePickAvatar();
    renderProfileSettings(res.profile);
    if (!res.canceled) {
      syncProfileWithServerAndHeader();
      showToast("Foto de perfil actualizada");
    }
  } catch (err) {
    showToast(err?.message || "No se pudo cargar la imagen");
  }
}

elBtnPrivPickAvatar.addEventListener("click", pickProfileAvatar);

elBtnPrivClearAvatar.addEventListener("click", async () => {
  const updated = await api.profileUpdate({ clearCustomAvatar: true });
  renderProfileSettings(updated);
  syncProfileWithServerAndHeader();
  showToast("Foto de perfil eliminada");
});

// Audio Tab Helpers & Event Wiring
function updateViewerMuteButton() {
  const muted = viewerSessionMuted || audioSettings.volume === 0;
  elBtnViewerMute.textContent = muted ? "🔇" : "🔊";
  elBtnViewerMute.title = muted ? "Activar sonido remoto" : "Silenciar sonido remoto";
}

async function applyViewerAudioOutput() {
  const shouldMute = viewerSessionMuted || audioSettings.volume === 0;
  elRemoteVideo.muted = shouldMute;
  elRemoteVideo.volume = Math.max(0, Math.min(1, (audioSettings.volume || 0) / 100));
  updateViewerMuteButton();

  if (typeof elRemoteVideo.setSinkId === "function") {
    const sinkId =
      audioSettings.playbackMode === "device" && audioSettings.playbackDeviceId
        ? audioSettings.playbackDeviceId
        : "default";
    try {
      await elRemoteVideo.setSinkId(sinkId);
    } catch {
      // fallback silently to default output
    }
  }
}

function renderAudioSettings() {
  elAudioTxOff.checked = audioSettings.transmitMode === "off";
  elAudioTxSystem.checked = audioSettings.transmitMode === "system";
  elAudioTxDevice.checked = audioSettings.transmitMode === "device";
  elSelectAudioTx.disabled = audioSettings.transmitMode !== "device";

  elAudioRxOff.checked = audioSettings.playbackMode === "off";
  elAudioRxDefault.checked = audioSettings.playbackMode === "default";
  elAudioRxDevice.checked = audioSettings.playbackMode === "device";
  elSelectAudioRx.disabled = audioSettings.playbackMode !== "device";

  elInputAudioVolume.value = String(audioSettings.volume);
  elInputAudioVolume.disabled = audioSettings.playbackMode === "off";
  elAudioVolumeLabel.textContent = `${audioSettings.volume}%`;
}

async function refreshAudioDeviceLists() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices.filter((d) => d.kind === "audioinput");
    const outputs = devices.filter((d) => d.kind === "audiooutput");

    elSelectAudioTx.innerHTML = "";
    if (!inputs.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Sin dispositivos de entrada detectados";
      elSelectAudioTx.appendChild(opt);
    } else {
      inputs.forEach((d, idx) => {
        const opt = document.createElement("option");
        opt.value = d.deviceId;
        opt.textContent = d.label || `Entrada de audio ${idx + 1}`;
        if (d.deviceId === audioSettings.transmitDeviceId) opt.selected = true;
        elSelectAudioTx.appendChild(opt);
      });
      if (!audioSettings.transmitDeviceId && inputs[0]) {
        audioSettings.transmitDeviceId = inputs[0].deviceId;
      }
    }

    elSelectAudioRx.innerHTML = "";
    if (!outputs.length) {
      const opt = document.createElement("option");
      opt.value = "default";
      opt.textContent = "Dispositivo predeterminado de Windows";
      elSelectAudioRx.appendChild(opt);
    } else {
      outputs.forEach((d, idx) => {
        const opt = document.createElement("option");
        opt.value = d.deviceId;
        opt.textContent = d.label || `Salida de audio ${idx + 1}`;
        if (d.deviceId === audioSettings.playbackDeviceId) opt.selected = true;
        elSelectAudioRx.appendChild(opt);
      });
      if (!audioSettings.playbackDeviceId && outputs[0]) {
        audioSettings.playbackDeviceId = outputs[0].deviceId;
      }
    }
  } catch (err) {
    console.warn("[Audio] No se pudieron listar dispositivos:", err.message);
  }
}

[elAudioTxOff, elAudioTxSystem, elAudioTxDevice].forEach((radio) => {
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    audioSettings.transmitMode = radio.value;
    saveAudioSettings();
    renderAudioSettings();
  });
});

elSelectAudioTx.addEventListener("change", () => {
  audioSettings.transmitDeviceId = elSelectAudioTx.value;
  saveAudioSettings();
});

[elAudioRxOff, elAudioRxDefault, elAudioRxDevice].forEach((radio) => {
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    audioSettings.playbackMode = radio.value;
    viewerSessionMuted = audioSettings.playbackMode === "off";
    saveAudioSettings();
    renderAudioSettings();
    applyViewerAudioOutput();
  });
});

elSelectAudioRx.addEventListener("change", () => {
  audioSettings.playbackDeviceId = elSelectAudioRx.value;
  saveAudioSettings();
  applyViewerAudioOutput();
});

elInputAudioVolume.addEventListener("input", () => {
  audioSettings.volume = Math.max(0, Math.min(100, Number(elInputAudioVolume.value) || 0));
  elAudioVolumeLabel.textContent = `${audioSettings.volume}%`;
  saveAudioSettings();
  applyViewerAudioOutput();
});

document.getElementById("btn-audio-refresh-devices").addEventListener("click", async () => {
  await refreshAudioDeviceLists();
  showToast("Dispositivos de audio actualizados");
});

// ---------- Boot ----------
async function init() {
  sysInfo = await api.getSystemInfo();
  elGenAppVersion.textContent = `Costamed Remote v${sysInfo.version || "1.0.3"}`;
  elGenAutoStart.checked = Boolean(sysInfo.autoStart);
  elGenAutoStart.disabled = !sysInfo.isPackaged;

  elMyPin.textContent = myPin;
  const savedPinPref = localStorage.getItem("costamed.pinEnabled");
  if (savedPinPref !== null) {
    elChkAutoPin.checked = savedPinPref === "1";
  }

  saveAudioSettings();
  renderAudioSettings();

  const [secCfg, profCfg] = await Promise.all([api.securityGet(), api.profileGet()]);
  renderSecuritySettings(secCfg);
  renderProfileSettings(profCfg);
  elDeviceSubtitle.textContent = `${profCfg.displayName} · v${sysInfo.version || "1.0.3"}`;

  // Always connect automatically to the managed Costamed Remote signaling server
  serverUrl = sysInfo.defaultServerUrl || "wss://costamed-remote-signaling.onrender.com";

  api.onUpdateStatus((state) => renderUpdateState(state));
  api.onHookKey((evt) => {
    if (!viewerSession || !viewerKeyboardCapture || elViewerOverlay.classList.contains("hidden")) return;
    if (evt.t === "kd" && isModifierVk(evt.vk)) {
      pressedModifierVks.add(evt.vk);
    } else if (evt.t === "ku" && isModifierVk(evt.vk)) {
      pressedModifierVks.delete(evt.vk);
    }
    viewerSession.sendReliable(evt);
  });
  const initialUpdate = await api.updaterGetState();
  renderUpdateState(initialUpdate);

  await detectLocalDisplaysAndSelectPrimary();
  startWeeklyIdRotationMonitor();
  connectSignaling();
}

init();
