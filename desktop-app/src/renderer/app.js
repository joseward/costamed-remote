import { RemoteSession } from "./webrtc.js";
import { getNormalizedVideoCoords, isModifierVk, mapKeyEventToInput } from "./inputMapper.js";

const api = window.costamedAPI;

// ---------- DOM Elements ----------
const elSessionTabbar = document.getElementById("session-tabbar");
const elTabHomeBtn = document.getElementById("tab-home-btn");
const elSessionTabsList = document.getElementById("session-tabs-list");
const elMainTopbar = document.getElementById("main-topbar");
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

// History & Favorites DOM
const elHistorySection = document.getElementById("history-section");
const elBtnHistAll = document.getElementById("btn-hist-all");
const elBtnHistFav = document.getElementById("btn-hist-fav");
const elHistoryCount = document.getElementById("history-count");
const elHistoryGrid = document.getElementById("history-grid");
const elAliasModal = document.getElementById("alias-modal");
const elAliasForm = document.getElementById("alias-modal-form");
const elAliasSub = document.getElementById("alias-modal-sub");
const elInputAliasName = document.getElementById("input-alias-name");

// On-demand PIN Modal DOM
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

// Viewer DOM
const elViewerOverlay = document.getElementById("viewer-overlay");
const elViewerPeerTitle = document.getElementById("viewer-peer-title");
const elViewerStage = document.getElementById("viewer-stage");
const elViewerMask = document.getElementById("viewer-connecting-mask");
const elViewerMaskText = document.getElementById("viewer-mask-text");
const elRemoteVideo = document.getElementById("remote-video");
const elWbCanvas = document.getElementById("viewer-wb-canvas");
const elWbToolbar = document.getElementById("wb-toolbar");
const elDropMask = document.getElementById("viewer-drop-mask");
const elViewerDisplayBar = document.getElementById("viewer-display-bar");
const elViewerQuality = document.getElementById("viewer-quality");
const elBtnViewerActions = document.getElementById("btn-viewer-actions");
const elViewerActionsMenu = document.getElementById("viewer-actions-menu");
const elBtnViewerScale = document.getElementById("btn-viewer-scale");
const elBtnViewerKbLock = document.getElementById("btn-viewer-kb-lock");
const elBtnViewerLockRemote = document.getElementById("btn-viewer-lock-remote");
const elBtnViewerWb = document.getElementById("btn-viewer-whiteboard");
const elBtnViewerFiles = document.getElementById("btn-viewer-files");
const elBtnViewerChat = document.getElementById("btn-viewer-chat");
const elViewerChatBadge = document.getElementById("viewer-chat-badge");
const elBtnViewerRecord = document.getElementById("btn-viewer-record");
const elBtnViewerMute = document.getElementById("btn-viewer-mute");
const elMetricE2e = document.getElementById("metric-e2e");
const elMetricRtt = document.getElementById("metric-rtt");
const elMetricFps = document.getElementById("metric-fps");
const elMetricRes = document.getElementById("metric-res");
const elMetricCodec = document.getElementById("metric-codec");

const elChatDrawer = document.getElementById("viewer-chat-drawer");
const elChatLog = document.getElementById("viewer-chat-log");
const elChatForm = document.getElementById("viewer-chat-form");
const elChatInput = document.getElementById("viewer-chat-input");
const elFilesDrawer = document.getElementById("viewer-files-drawer");
const elFilesList = document.getElementById("viewer-files-list");
const elToast = document.getElementById("toast");

// Update Center DOM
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

// Settings DOM
const elSecIntAlways = document.getElementById("sec-int-always");
const elSecIntVisible = document.getElementById("sec-int-visible");
const elSecIntNever = document.getElementById("sec-int-never");
const elSecProfileSelect = document.getElementById("sec-profile-select");
const elBtnSecDeleteProfile = document.getElementById("btn-sec-delete-profile");
const elSecProfileEnabledRow = document.getElementById("sec-profile-enabled-row");
const elSecProfileEnabled = document.getElementById("sec-profile-enabled");
const elSecUnattended = document.getElementById("sec-unattended-enabled");
const elSecPwStatus = document.getElementById("sec-password-status");
const elBtnSecTogglePw = document.getElementById("btn-sec-toggle-pw");
const elBtnSecClearPw = document.getElementById("btn-sec-clear-pw");
const elProfilePwModal = document.getElementById("profile-pw-modal");
const elProfilePwForm = document.getElementById("profile-pw-form");
const elProfilePwTitle = document.getElementById("profile-pw-title");
const elSecPwInput = document.getElementById("sec-pw-input");
const elSecPwConfirm = document.getElementById("sec-pw-confirm");
const elSecPwError = document.getElementById("sec-pw-error");
const elNewProfileModal = document.getElementById("new-profile-modal");
const elNewProfileForm = document.getElementById("new-profile-form");
const elInputNewProfileName = document.getElementById("input-new-profile-name");
const elNewProfileError = document.getElementById("new-profile-error");
const elSecAllowInput = document.getElementById("sec-allow-input");
const elSecAllowShortcuts = document.getElementById("sec-allow-shortcuts");
const elSecAllowClipboard = document.getElementById("sec-allow-clipboard");
const elSecAllowFiles = document.getElementById("sec-allow-files");
const elSecAllowWhiteboard = document.getElementById("sec-allow-whiteboard");
const elSecAllowBlockLocal = document.getElementById("sec-allow-block-local");
const elSecRotatePin = document.getElementById("sec-rotate-pin-session");
const elSecLockDisconnect = document.getElementById("sec-lock-on-disconnect");
const elSecRegenIdDisconnect = document.getElementById("sec-regen-id-disconnect");
const elSecWhitelistEnabled = document.getElementById("sec-whitelist-enabled");
const elSecWhitelistControls = document.getElementById("sec-whitelist-controls");
const elSecWhitelistInput = document.getElementById("sec-whitelist-input");
const elSecWhitelistList = document.getElementById("sec-whitelist-list");
const elSecIdleEnabled = document.getElementById("sec-idle-enabled");
const elSecIdleMinutes = document.getElementById("sec-idle-minutes");
const elSecAuditList = document.getElementById("sec-audit-list");

const elGenAutoStart = document.getElementById("gen-autostart");
const elGenAutoUpdate = document.getElementById("gen-auto-update");
const elGenAppVersion = document.getElementById("gen-app-version");
const elGenElevationStatus = document.getElementById("gen-elevation-status");
const elBtnGenRestartAdmin = document.getElementById("btn-gen-restart-admin");
const elBtnGenToggleService = document.getElementById("btn-gen-toggle-service");

// Privacy Tab DOM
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

// Audio Tab DOM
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

// ---------- Application State ----------
let sysInfo = { hostname: "Equipo Windows", username: "Usuario", defaultServerUrl: "wss://costamed-remote-signaling.onrender.com" };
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
let hostPeerMeta = null;
let hostAutoMinimized = false;
let hostIncomingTransfer = null;

// Multi-tab Viewer Sessions: peerId -> tabContext
const viewerTabs = new Map();
let activeViewerPeerId = null;

let pendingIncoming = null;
let pendingOutboundTarget = null;
let toastTimer = null;

// History & Alias Modal State
let historyItems = [];
let historyFilter = "all"; // 'all' | 'fav'
let aliasEditingId = null;

// Update Center State
let updateState = null;
let autoInstallCountdownTimer = null;
let autoInstallSecondsLeft = 0;
let bannerDismissedForVersion = null;
let installOnDownloadComplete = false;

// Security, Privacy & Audio State + Clipboard & Idle Monitors
let securitySettings = null;
let selectedProfileId = "default";
let activeHostProfilePermissions = null;
let activeHostProfileName = "Predeterminado";
let profileSettings = null;
let audioSettings = loadAudioSettings();
let hostIdleTimer = null;
let lastRemoteActivityAt = 0;
let clipboardSyncTimer = null;
let lastClipboardText = "";

// Mouse coalescing & Whiteboard Drawing State
let pendingMouseMove = null;
let lastSentMousePos = { x: -1, y: -1 };
let mouseMoveRaf = null;
const pressedModifierVks = new Set();
let wbColor = "#ef4444";
let wbDrawing = false;
let wbLastPoint = null;
let recordTickTimer = null;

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
  } catch {}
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
  } catch {}
  api.setAudioLoopback(audioSettings.transmitMode === "system");
}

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

function formatSize(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showToast(message) {
  elToast.textContent = message;
  elToast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add("hidden"), 2800);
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

function getActiveTab() {
  if (!activeViewerPeerId) return null;
  return viewerTabs.get(activeViewerPeerId) || null;
}

function isRemoteSessionActive() {
  return Boolean(hostSession || viewerTabs.size > 0);
}

// ---------- Displays ----------
async function detectLocalDisplaysAndSelectPrimary() {
  localDisplays = await api.getDisplays();
  if (!localDisplays.length) return;
  const current = localDisplays.find((d) => d.sourceId === activeHostSourceId);
  const chosen = current || localDisplays.find((d) => d.isPrimary) || localDisplays[0];
  activeHostSourceId = chosen.sourceId;
  await api.selectCaptureSource(chosen.sourceId, chosen.displayId);
}

// ---------- Clipboard Sync (Bidirectional) ----------
function ensureClipboardSyncLoop() {
  if (!isRemoteSessionActive()) {
    if (clipboardSyncTimer) {
      clearInterval(clipboardSyncTimer);
      clipboardSyncTimer = null;
    }
    return;
  }
  if (clipboardSyncTimer) return;

  api.clipboardReadText().then((t) => {
    lastClipboardText = t || "";
  });

  clipboardSyncTimer = setInterval(async () => {
    if (!isRemoteSessionActive()) {
      ensureClipboardSyncLoop();
      return;
    }
    const text = await api.clipboardReadText();
    if (!text || text === lastClipboardText || text.length > 64000) return;
    lastClipboardText = text;

    // Push to active viewer tab
    const activeTab = getActiveTab();
    if (activeTab && activeTab.session) {
      activeTab.session.sendReliable({ t: "clip", text });
    }
    // Push to connected viewer if we are acting as Host and active profile permits clipboard sync
    const hostPerms = activeHostProfilePermissions || securitySettings;
    if (hostSession && hostPerms?.allowClipboardSync !== false) {
      hostSession.sendReliable({ t: "clip", text });
    }
  }, 700);
}

async function applyIncomingClipboard(text) {
  if (typeof text !== "string" || !text || text === lastClipboardText) return;
  lastClipboardText = text;
  await api.clipboardWriteText(text);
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

      case "webrtc-offer": {
        const tab = viewerTabs.get(msg.fromId);
        if (tab && tab.session) {
          await tab.session.handleOffer(msg.sdp);
        }
        break;
      }

      case "webrtc-answer":
        if (hostSession && hostSession.peerId === msg.fromId) {
          await hostSession.handleAnswer(msg.sdp);
        }
        break;

      case "webrtc-ice": {
        if (hostSession && hostSession.peerId === msg.fromId) {
          await hostSession.handleIceCandidate(msg.candidate);
        }
        const tab = viewerTabs.get(msg.fromId);
        if (tab && tab.session) {
          await tab.session.handleIceCandidate(msg.candidate);
        }
        break;
      }

      case "session-end": {
        if (hostSession && hostSession.peerId === msg.fromId) {
          closeHostSession(false);
          showToast("El usuario remoto cerró la sesión.");
        }
        if (viewerTabs.has(msg.fromId)) {
          closeViewerTab(msg.fromId, false);
          showToast(msg.reason || "El equipo remoto finalizó la sesión.");
        }
        break;
      }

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
    await acceptIncomingConnection(msg, {
      profileId: decision.profileId || "default",
      profileName: decision.profileName || "Predeterminado",
      usedTempPin: decision.via === "PIN",
    });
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

  pendingIncoming = msg;
  const callerName = msg.fromName || "Usuario Costamed Remote";
  renderAvatarInto(elIncomingAvatar, msg.fromAvatar || "", callerName);
  elIncomingName.textContent = callerName;
  elIncomingId.textContent = `ID: ${msg.fromFormattedId || formatId(msg.fromId)}`;
  elIncomingModal.classList.remove("hidden");
  await api.showWindow();
}

async function handleHostIncomingFile(evt) {
  const hostPerms = activeHostProfilePermissions || securitySettings;
  if (hostPerms?.allowFileTransfer === false) {
    if (evt.kind === "meta" && evt.meta.op === "start") {
      hostSession?.sendFileMeta({ op: "rejected", transferId: evt.meta.transferId, reason: "El perfil activo no permite transferencia de archivos." });
    }
    return;
  }

  if (evt.kind === "meta") {
    const m = evt.meta;
    if (m.op === "start") {
      try {
        const started = await api.filesBeginReceive(m.transferId, m.name, m.size);
        hostIncomingTransfer = {
          transferId: m.transferId,
          fileName: started.fileName,
          size: m.size,
          received: 0,
          isExecutable: Boolean(started.isExecutable),
        };
        showToast(
          started.isExecutable
            ? `Aviso: recibiendo archivo ejecutable (${started.fileName})`
            : `Recibiendo archivo: ${started.fileName}`
        );
      } catch (err) {
        hostSession?.sendFileMeta({ op: "rejected", transferId: m.transferId, reason: err?.message || "Archivo rechazado." });
      }
    } else if (m.op === "end" && hostIncomingTransfer && hostIncomingTransfer.transferId === m.transferId) {
      const done = await api.filesFinishReceive(m.transferId, false);
      hostIncomingTransfer = null;
      if (done) {
        hostSession?.sendFileMeta({ op: "ack", transferId: m.transferId, fileName: done.fileName });
        showToast(
          done.isExecutable
            ? `Ejecutable guardado en Descargas\\Costamed Remote\\${done.fileName} (verifica antes de abrir)`
            : `Archivo guardado en Descargas\\Costamed Remote\\${done.fileName}`
        );
      }
    }
  } else if (evt.kind === "chunk" && hostIncomingTransfer) {
    hostIncomingTransfer.received += evt.data.byteLength;
    const ok = await api.filesWriteChunk(hostIncomingTransfer.transferId, evt.data);
    if (!ok) {
      hostSession?.sendFileMeta({
        op: "rejected",
        transferId: hostIncomingTransfer.transferId,
        reason: "Archivo excede el límite permitido (500 MB).",
      });
      hostIncomingTransfer = null;
    }
  }
}

async function acceptIncomingConnection(req, authInfo = {}) {
  pendingIncoming = null;
  elIncomingModal.classList.add("hidden");

  await detectLocalDisplaysAndSelectPrimary();

  const appliedProfileId = authInfo.profileId || "default";
  activeHostProfileName = authInfo.profileName || "Predeterminado";
  activeHostProfilePermissions = await api.securitySetActiveProfile(appliedProfileId);

  hostAutoMinimized = false;
  hostPeerMeta = {
    id: req.fromId,
    name: req.fromName || "Usuario remoto",
    profileName: activeHostProfileName,
  };

  hostSession = new RemoteSession({
    role: "host",
    peerId: req.fromId,
    iceServers: dynamicIceServers,
    sendSignal,
    onStateChange: (state) => {
      if (state === "connected" && !hostAutoMinimized) {
        hostAutoMinimized = true;
        api.hostHudShow({
          peerName: `${hostPeerMeta.name} (${activeHostProfileName})`,
          peerId: hostPeerMeta.id,
          inputLocked: false,
        });
        setTimeout(() => {
          if (hostSession && viewerTabs.size === 0) {
            api.minimizeWindow();
          }
        }, 250);
      } else if (state === "failed" || state === "closed") {
        closeHostSession(false);
      }
    },
    onFileMessage: handleHostIncomingFile,
    onControlMessage: async (msg) => {
      if (msg.type === "channel-open") {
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
          hostSession?.sendReliable({ t: "active-display", activeSourceId: activeHostSourceId });
        }
        return;
      }

      if (msg.t === "set-quality" && msg.preset) {
        await hostSession?.applyEncodingPreset(msg.preset, msg.adaptiveTier || null);
        return;
      }

      if (msg.t === "clip") {
        const hostPerms = activeHostProfilePermissions || securitySettings;
        if (hostPerms?.allowClipboardSync !== false) {
          await applyIncomingClipboard(msg.text);
        }
        return;
      }

      if (msg.t === "chat") {
        await api.hostHudChatIncoming({ sender: msg.sender || hostPeerMeta?.name || "Remoto", text: msg.text });
        return;
      }

      if (msg.t === "wb") {
        api.hostWhiteboardCmd(msg);
        return;
      }

      if (msg.t === "lock-local") {
        const applied = await api.hostSetLocalLock(Boolean(msg.locked));
        hostSession?.sendReliable({ t: "lock-local-state", locked: applied });
        return;
      }

      lastRemoteActivityAt = Date.now();
      api.injectInput(msg);
    },
  });

  try {
    await api.setAudioLoopback(audioSettings.transmitMode === "system");
    await hostSession.startAsHost("auto", audioSettings);
    startHostIdleMonitor();
    ensureClipboardSyncLoop();
    elHostPeerLabel.textContent = `Controlado por ${req.fromName} (ID ${req.fromFormattedId || formatId(req.fromId)}) · Perfil: ${activeHostProfileName}`;
    elHostBanner.classList.remove("hidden");

    // Rotate temporary PIN automatically once consumed if enabled in Settings -> Security
    if (authInfo.usedTempPin && securitySettings?.rotatePinAfterSession !== false) {
      myPin = generatePin();
      elMyPin.textContent = myPin;
    }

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
  if (hostIncomingTransfer) {
    api.filesFinishReceive(hostIncomingTransfer.transferId, true);
    hostIncomingTransfer = null;
  }
  api.hostHudClose();

  if (!hostSession) return;
  const peerId = hostSession.peerId;
  const peerName = hostPeerMeta?.name || "";
  const shouldLockWin = Boolean(activeHostProfilePermissions?.lockWindowsOnDisconnect);
  hostSession.close();
  hostSession = null;
  hostPeerMeta = null;
  activeHostProfilePermissions = null;
  activeHostProfileName = "Predeterminado";
  api.securitySetActiveProfile(null);
  elHostBanner.classList.add("hidden");
  api.securityAuditLog({ type: "disconnected", peerId, peerName, summary: customReason });
  if (notifyPeer) {
    sendSignal({
      type: "session-end",
      targetId: peerId,
      reason: customReason,
    });
  }

  ensureClipboardSyncLoop();

  if (securitySettings?.regenerateIdOnDisconnect && ws && ws.readyState === WebSocket.OPEN) {
    sendSignal({ type: "regenerate-id" });
  }
  if (shouldLockWin) {
    api.securityLockWindows();
  }

  maybeStartAutoInstallCountdown();
}

// ---------- Multi-Tab Viewer Flow ----------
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

  if (msg.status === "pin-required" || msg.reason === "PIN_REQUIRED") {
    elBtnConnect.disabled = false;
    setFeedback("", "info");
    openPinModal(msg.fromId, msg.fromName, msg.fromAvatar || "", msg.canAskApproval !== false);
    return;
  }

  if (msg.status === "pin-invalid" || msg.reason === "PIN_INVALID") {
    elBtnConnect.disabled = false;
    elBtnPinSubmit.disabled = false;
    elPinModalError.textContent = "PIN o contraseña incorrectos. Intenta de nuevo.";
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

  // Record in Recent Connections history
  historyItems = await api.historyRecord({
    id: msg.fromId,
    name: msg.fromName || formatId(msg.fromId),
    avatar: msg.fromAvatar || "",
  });
  renderHistoryGrid();

  // If tab already exists, switch to it
  if (viewerTabs.has(msg.fromId)) {
    switchToViewerTab(msg.fromId);
    return;
  }

  const preset = elSelectQuality.value;
  const tab = {
    peerId: msg.fromId,
    peerName: msg.fromName || formatId(msg.fromId),
    peerAvatar: msg.fromAvatar || "",
    quality: preset,
    stream: null,
    displays: [],
    activeDisplayId: null,
    connected: false,
    reconnecting: false,
    muted: audioSettings.playbackMode === "off",
    kbCapture: true,
    scaleNative: false,
    remoteLocked: false,
    whiteboardActive: false,
    chatOpen: false,
    filesOpen: false,
    chatMessages: [],
    unreadChat: 0,
    transfers: [],
    stats: null,
    recorder: null,
    recordedChunks: [],
    recordingStartAt: 0,
    session: null,
  };

  tab.session = new RemoteSession({
    role: "viewer",
    peerId: msg.fromId,
    iceServers: dynamicIceServers,
    sendSignal,
    onRemoteStream: (stream) => {
      tab.stream = stream;
      tab.connected = true;
      tab.reconnecting = false;
      if (activeViewerPeerId === tab.peerId) {
        syncActiveViewerUI();
        elRemoteVideo.focus();
      }
      tab.session?.sendReliable({ t: "set-quality", preset: tab.quality });
    },
    onStateChange: (state) => {
      if (state === "connected") {
        tab.connected = true;
        tab.reconnecting = false;
        if (activeViewerPeerId === tab.peerId) {
          elViewerMask.classList.add("hidden");
        }
      } else if (state === "reconnecting") {
        tab.reconnecting = true;
        if (activeViewerPeerId === tab.peerId) {
          elViewerMaskText.textContent = "Reconectando enlace P2P...";
          elViewerMask.classList.remove("hidden");
        }
      } else if (state === "failed" || state === "closed") {
        closeViewerTab(tab.peerId, false);
        showToast(`Conexión con ${tab.peerName} finalizada.`);
      }
    },
    onFileMessage: (evt) => handleViewerFileMessage(tab, evt),
    onControlMessage: async (data) => {
      if (data.t === "displays" && Array.isArray(data.displays)) {
        tab.displays = data.displays;
        tab.activeDisplayId = data.activeSourceId;
        if (activeViewerPeerId === tab.peerId) {
          populateRemoteDisplays(tab.displays, tab.activeDisplayId);
        }
      } else if (data.t === "active-display" && data.activeSourceId) {
        tab.activeDisplayId = data.activeSourceId;
        if (activeViewerPeerId === tab.peerId) {
          setActiveRemoteDisplayButton(tab.activeDisplayId);
        }
      } else if (data.t === "clip") {
        await applyIncomingClipboard(data.text);
      } else if (data.t === "chat") {
        tab.chatMessages.push({ sender: data.sender || tab.peerName, text: data.text, mine: false });
        if (activeViewerPeerId !== tab.peerId || !tab.chatOpen) {
          tab.unreadChat += 1;
        }
        if (activeViewerPeerId === tab.peerId) {
          renderViewerChat(tab);
          updateChatBadge(tab);
        }
        renderSessionTabBar();
      } else if (data.t === "lock-local-state") {
        tab.remoteLocked = Boolean(data.locked);
        if (activeViewerPeerId === tab.peerId) {
          elBtnViewerLockRemote.classList.toggle("active", tab.remoteLocked);
        }
        showToast(tab.remoteLocked ? "Entrada física del equipo remoto bloqueada" : "Entrada física desbloqueada");
      }
    },
    onStats: (stats) => {
      tab.stats = stats;
      if (tab.quality === "auto" && stats.tierChanged && tab.session) {
        tab.session.sendReliable({ t: "set-quality", preset: "auto", adaptiveTier: stats.adaptiveTier });
      }
      if (activeViewerPeerId === tab.peerId) {
        updateTelemetryHud(stats);
      }
    },
  });

  viewerTabs.set(msg.fromId, tab);
  ensureClipboardSyncLoop();
  await tab.session.prepareViewer();
  switchToViewerTab(msg.fromId);
}

function renderSessionTabBar() {
  if (viewerTabs.size === 0) {
    elSessionTabbar.classList.add("hidden");
    return;
  }

  elSessionTabbar.classList.remove("hidden");
  elTabHomeBtn.classList.toggle("active", activeViewerPeerId === null);
  elSessionTabsList.innerHTML = "";

  for (const [peerId, tab] of viewerTabs.entries()) {
    const btn = document.createElement("div");
    btn.className = "session-tab" + (activeViewerPeerId === peerId ? " active" : "");

    const label = document.createElement("span");
    const badgeTxt = tab.unreadChat > 0 ? ` (${tab.unreadChat})` : "";
    label.textContent = `${tab.peerName} · ${formatId(peerId)}${badgeTxt}`;
    btn.appendChild(label);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "session-tab-close";
    closeBtn.textContent = "×";
    closeBtn.title = "Cerrar sesión";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeViewerTab(peerId, true);
    });
    btn.appendChild(closeBtn);

    btn.addEventListener("click", () => switchToViewerTab(peerId));
    elSessionTabsList.appendChild(btn);
  }
}

function switchToHomeView() {
  releaseHeldModifiers();
  api.setViewerKeyboardHook(false);
  activeViewerPeerId = null;
  elViewerOverlay.classList.add("hidden");
  elMainTopbar.classList.remove("hidden");
  if (elSettingsView.classList.contains("hidden")) {
    elDashboardView.classList.remove("hidden");
  }
  elRemoteVideo.srcObject = null;
  renderSessionTabBar();
}

function switchToViewerTab(peerId) {
  const tab = viewerTabs.get(peerId);
  if (!tab) {
    switchToHomeView();
    return;
  }

  releaseHeldModifiers();
  activeViewerPeerId = peerId;
  elMainTopbar.classList.add("hidden");
  elDashboardView.classList.add("hidden");
  elSettingsView.classList.add("hidden");
  elBtnOpenSettings.classList.remove("active");
  elViewerOverlay.classList.remove("hidden");

  syncActiveViewerUI();
  renderSessionTabBar();
  api.setViewerKeyboardHook(Boolean(tab.kbCapture));
}

function syncActiveViewerUI() {
  const tab = getActiveTab();
  if (!tab) return;

  elViewerPeerTitle.textContent = `${tab.peerName} · ${formatId(tab.peerId)}`;
  elViewerQuality.value = tab.quality;

  if (tab.stream) {
    if (elRemoteVideo.srcObject !== tab.stream) {
      elRemoteVideo.srcObject = tab.stream;
    }
    elRemoteVideo.play().catch(() => {});
  } else {
    elRemoteVideo.srcObject = null;
  }

  if (tab.connected && !tab.reconnecting) {
    elViewerMask.classList.add("hidden");
  } else {
    elViewerMaskText.textContent = tab.reconnecting ? "Reconectando enlace P2P..." : "Estableciendo enlace P2P de baja latencia...";
    elViewerMask.classList.remove("hidden");
  }

  populateRemoteDisplays(tab.displays, tab.activeDisplayId);
  applyViewerScaleMode(tab);
  updateViewerKbLockButton(tab);
  elBtnViewerLockRemote.classList.toggle("active", tab.remoteLocked);
  elBtnViewerWb.classList.toggle("active", tab.whiteboardActive);
  elWbToolbar.classList.toggle("hidden", !tab.whiteboardActive);
  elWbCanvas.classList.toggle("hidden", !tab.whiteboardActive);
  if (tab.whiteboardActive) resizeWbCanvas();

  elChatDrawer.classList.toggle("hidden", !tab.chatOpen);
  elFilesDrawer.classList.toggle("hidden", !tab.filesOpen);
  elBtnViewerChat.classList.toggle("active", tab.chatOpen);
  elBtnViewerFiles.classList.toggle("active", tab.filesOpen);

  if (tab.chatOpen) tab.unreadChat = 0;
  renderViewerChat(tab);
  updateChatBadge(tab);
  renderFilesTransferList(tab);
  updateRecordButton(tab);
  applyViewerAudioOutput(tab);
  if (tab.stats) updateTelemetryHud(tab.stats);
}

async function closeViewerTab(peerId, notifyPeer = true) {
  const tab = viewerTabs.get(peerId);
  if (!tab) return;

  if (tab.recorder && tab.recorder.state === "recording") {
    await stopTabRecording(tab);
  }
  if (tab.whiteboardActive) {
    tab.session?.sendReliable({ t: "wb", op: "close" });
  }
  if (tab.remoteLocked) {
    tab.session?.sendReliable({ t: "lock-local", locked: false });
  }

  tab.session?.close();
  viewerTabs.delete(peerId);

  if (notifyPeer) {
    sendSignal({ type: "session-end", targetId: peerId });
  }

  if (activeViewerPeerId === peerId) {
    const nextKey = viewerTabs.keys().next().value || null;
    if (nextKey) switchToViewerTab(nextKey);
    else switchToHomeView();
  } else {
    renderSessionTabBar();
  }

  ensureClipboardSyncLoop();
  maybeStartAutoInstallCountdown();
}

function setActiveRemoteDisplayButton(sourceId) {
  elViewerDisplayBar.querySelectorAll(".display-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.sourceId === sourceId);
  });
}

function populateRemoteDisplays(displays, activeSourceId) {
  elViewerDisplayBar.innerHTML = "";
  if (!displays || displays.length <= 1) {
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
      const tab = getActiveTab();
      if (!tab) return;
      tab.activeDisplayId = d.sourceId;
      setActiveRemoteDisplayButton(d.sourceId);
      tab.session?.sendReliable({
        t: "switch-display",
        sourceId: d.sourceId,
        preset: tab.quality,
      });
      elRemoteVideo.focus();
    });
    elViewerDisplayBar.appendChild(btn);
  });

  elViewerDisplayBar.classList.remove("hidden");
}

function applyViewerScaleMode(tab) {
  const native = Boolean(tab?.scaleNative);
  elRemoteVideo.classList.toggle("scale-native", native);
  elViewerStage.classList.toggle("scale-native-wrap", native);
  elBtnViewerScale.classList.toggle("active", native);
  elBtnViewerScale.title = native
    ? "Escala 1:1 original (activa). Clic para ajustar a la ventana."
    : "Ajustar a la ventana. Clic para ver en tamaño 1:1 original.";
}

function updateTelemetryHud(stats) {
  if (stats.securityCode) {
    elMetricE2e.textContent = `🛡 ${stats.securityCode}`;
    elMetricE2e.classList.remove("hidden");
  }
  if (stats.rttMs != null) {
    elMetricRtt.textContent = `${stats.rttMs} ms`;
    elMetricRtt.className =
      "metric-pill " + (stats.rttMs <= 25 ? "good" : stats.rttMs <= 65 ? "mid" : "bad");
  }
  elMetricFps.textContent = `${stats.fps} FPS`;
  if (stats.width && stats.height) {
    elMetricRes.textContent = `${stats.width}×${stats.height}`;
  }
  elMetricCodec.textContent = stats.bitrateMbps > 0 ? `${stats.codec} · ${stats.bitrateMbps} Mbps` : stats.codec;
}

function updateViewerKbLockButton(tab) {
  const active = Boolean(tab?.kbCapture);
  elBtnViewerKbLock.classList.toggle("active", active);
  elBtnViewerKbLock.title = active
    ? "Atajos de Windows capturados (Win+R, Alt+Tab van solo al equipo remoto). Clic para pausar."
    : "Captura de atajos pausada. Clic para activar.";
}

function releaseHeldModifiers() {
  const tab = getActiveTab();
  if (!tab || !tab.session) {
    pressedModifierVks.clear();
    return;
  }
  for (const vk of pressedModifierVks) {
    tab.session.sendReliable({ t: "ku", vk, ext: 0 });
  }
  pressedModifierVks.clear();
}

// ---------- Chat Drawer ----------
function updateChatBadge(tab) {
  const count = tab?.unreadChat || 0;
  elViewerChatBadge.textContent = String(count);
  elViewerChatBadge.classList.toggle("hidden", count <= 0);
}

function renderViewerChat(tab) {
  elChatLog.innerHTML = "";
  if (!tab) return;
  for (const m of tab.chatMessages) {
    const div = document.createElement("div");
    div.className = "chat-bubble " + (m.mine ? "mine" : "remote");
    const meta = document.createElement("div");
    meta.className = "chat-bubble-meta";
    meta.textContent = m.sender;
    const body = document.createElement("div");
    body.textContent = m.text;
    div.appendChild(meta);
    div.appendChild(body);
    elChatLog.appendChild(div);
  }
  elChatLog.scrollTop = elChatLog.scrollHeight;
}

elChatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const tab = getActiveTab();
  if (!tab) return;
  const text = elChatInput.value.trim();
  if (!text) return;
  elChatInput.value = "";
  const myName = profileSettings?.displayName || "Tú";
  tab.chatMessages.push({ sender: "Tú", text, mine: true });
  tab.session?.sendReliable({ t: "chat", sender: myName, text });
  renderViewerChat(tab);
});

// ---------- P2P File Transfer ----------
function renderFilesTransferList(tab) {
  elFilesList.innerHTML = "";
  if (!tab || !tab.transfers.length) {
    const p = document.createElement("div");
    p.className = "muted-text";
    p.textContent = "Aún no hay transferencias en esta sesión.";
    elFilesList.appendChild(p);
    return;
  }

  for (const tr of tab.transfers) {
    const card = document.createElement("div");
    card.className = "file-transfer-item";

    const name = document.createElement("div");
    name.className = "file-transfer-name";
    name.textContent = tr.name;

    const meta = document.createElement("div");
    meta.className = "file-transfer-meta";
    const left = document.createElement("span");
    left.textContent = `${formatSize(tr.size)} · ${tr.statusText}`;
    const right = document.createElement("span");
    right.textContent = `${tr.progress}%`;
    meta.appendChild(left);
    meta.appendChild(right);

    const track = document.createElement("div");
    track.className = "upd-progress-track";
    const fill = document.createElement("div");
    fill.className = "upd-progress-fill";
    fill.style.width = `${tr.progress}%`;
    track.appendChild(fill);

    card.appendChild(name);
    card.appendChild(meta);
    card.appendChild(track);
    elFilesList.appendChild(card);
  }
}

function handleViewerFileMessage(tab, evt) {
  if (evt.kind !== "meta") return;
  const m = evt.meta;
  const tr = tab.transfers.find((x) => x.transferId === m.transferId);
  if (!tr) return;
  if (m.op === "ack") {
    tr.progress = 100;
    tr.statusText = "Enviado";
    if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);
    showToast(`Archivo recibido por ${tab.peerName}: ${tr.name}`);
  } else if (m.op === "rejected") {
    tr.statusText = m.reason || "Rechazado";
    if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);
    showToast(tr.statusText);
  }
}

async function sendFilesToActiveTab(fileList) {
  const tab = getActiveTab();
  if (!tab || !tab.session || !fileList.length) return;

  tab.filesOpen = true;
  tab.chatOpen = false;
  syncActiveViewerUI();

  for (const f of fileList) {
    const transferId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry = {
      transferId,
      name: f.name,
      size: f.size,
      progress: 0,
      statusText: "Enviando...",
    };
    tab.transfers.unshift(entry);
    if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);

    try {
      await tab.session.sendFile(
        { transferId, name: f.name, size: f.size, path: f.path },
        (filePath, offset, length) => api.filesReadChunk(filePath, offset, length),
        (pct) => {
          entry.progress = pct;
          if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);
        }
      );
      entry.progress = 100;
      entry.statusText = "Completado";
      if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);
    } catch (err) {
      entry.statusText = err?.message || "Error";
      if (activeViewerPeerId === tab.peerId) renderFilesTransferList(tab);
    }
  }
}

document.getElementById("btn-files-send").addEventListener("click", async () => {
  const picked = await api.filesPickToSend();
  if (picked.length) await sendFilesToActiveTab(picked);
});

document.getElementById("btn-files-open-dir").addEventListener("click", () => {
  api.filesOpenFolder("downloads");
});

// Drag & Drop directly onto remote viewer screen
elViewerStage.addEventListener("dragover", (e) => {
  if (!getActiveTab()) return;
  e.preventDefault();
  elDropMask.classList.remove("hidden");
});

elViewerStage.addEventListener("dragleave", (e) => {
  if (e.target === elViewerStage) {
    elDropMask.classList.add("hidden");
  }
});

elViewerStage.addEventListener("drop", async (e) => {
  e.preventDefault();
  elDropMask.classList.add("hidden");
  const rawPaths = Array.from(e.dataTransfer?.files || [])
    .map((f) => f.path)
    .filter(Boolean);
  if (!rawPaths.length) return;
  const approvedFiles = await api.filesRegisterDrop(rawPaths);
  if (approvedFiles.length) {
    await sendFilesToActiveTab(approvedFiles);
  } else {
    showToast("Ningún archivo válido (máx. 500 MB por archivo).");
  }
});

// ---------- Whiteboard (Draw on Remote Screen) ----------
function resizeWbCanvas() {
  const rect = elViewerStage.getBoundingClientRect();
  elWbCanvas.width = Math.max(1, Math.round(rect.width));
  elWbCanvas.height = Math.max(1, Math.round(rect.height));
}

function clearLocalWbCanvas() {
  const ctx = elWbCanvas.getContext("2d");
  ctx.clearRect(0, 0, elWbCanvas.width, elWbCanvas.height);
}

window.addEventListener("resize", () => {
  const tab = getActiveTab();
  if (tab && tab.whiteboardActive) resizeWbCanvas();
});

elWbCanvas.addEventListener("mousedown", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.whiteboardActive) return;
  const pt = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!pt) return;
  wbDrawing = true;
  wbLastPoint = { nx: pt.x, ny: pt.y, cx: e.offsetX, cy: e.offsetY };
});

elWbCanvas.addEventListener("mousemove", (e) => {
  if (!wbDrawing || !wbLastPoint) return;
  const tab = getActiveTab();
  if (!tab || !tab.whiteboardActive) return;
  const pt = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!pt) return;

  const ctx = elWbCanvas.getContext("2d");
  ctx.strokeStyle = wbColor;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(wbLastPoint.cx, wbLastPoint.cy);
  ctx.lineTo(e.offsetX, e.offsetY);
  ctx.stroke();

  tab.session?.sendReliable({
    t: "wb",
    op: "draw",
    x1: wbLastPoint.nx,
    y1: wbLastPoint.ny,
    x2: pt.x,
    y2: pt.y,
    color: wbColor,
    width: 4,
  });

  wbLastPoint = { nx: pt.x, ny: pt.y, cx: e.offsetX, cy: e.offsetY };
});

window.addEventListener("mouseup", () => {
  wbDrawing = false;
  wbLastPoint = null;
});

document.querySelectorAll(".wb-color").forEach((btn) => {
  btn.addEventListener("click", () => {
    wbColor = btn.dataset.color || "#ef4444";
    document.querySelectorAll(".wb-color").forEach((b) => b.classList.toggle("active", b === btn));
  });
});

document.getElementById("btn-wb-clear").addEventListener("click", () => {
  clearLocalWbCanvas();
  getActiveTab()?.session?.sendReliable({ t: "wb", op: "clear" });
});

document.getElementById("btn-wb-exit").addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.whiteboardActive = false;
  clearLocalWbCanvas();
  tab.session?.sendReliable({ t: "wb", op: "close" });
  syncActiveViewerUI();
  elRemoteVideo.focus();
});

// ---------- Local Session Recording (.webm) ----------
function updateRecordButton(tab) {
  if (!tab || !tab.recorder || tab.recorder.state !== "recording") {
    elBtnViewerRecord.classList.remove("recording");
    elBtnViewerRecord.textContent = "⏺";
    elBtnViewerRecord.title = "Grabar sesión localmente (.webm)";
    return;
  }
  const sec = Math.max(0, Math.floor((Date.now() - tab.recordingStartAt) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  elBtnViewerRecord.classList.add("recording");
  elBtnViewerRecord.textContent = `⏹ ${mm}:${ss}`;
  elBtnViewerRecord.title = "Detener grabación y guardar";
}

function startTabRecording(tab) {
  if (!tab || !tab.stream) {
    showToast("Espera a que cargue el video antes de grabar.");
    return;
  }
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";
  tab.recordedChunks = [];
  tab.recordingStartAt = Date.now();
  const rec = new MediaRecorder(tab.stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) tab.recordedChunks.push(e.data);
  };
  rec.start(1000);
  tab.recorder = rec;
  updateRecordButton(tab);
  if (!recordTickTimer) {
    recordTickTimer = setInterval(() => {
      const active = getActiveTab();
      if (active) updateRecordButton(active);
    }, 1000);
  }
  showToast("Grabación iniciada");
}

function stopTabRecording(tab) {
  return new Promise((resolve) => {
    if (!tab || !tab.recorder || tab.recorder.state !== "recording") {
      resolve();
      return;
    }
    const rec = tab.recorder;
    rec.onstop = async () => {
      try {
        const blob = new Blob(tab.recordedChunks, { type: "video/webm" });
        const buf = new Uint8Array(await blob.arrayBuffer());
        const saved = await api.recordingSave(buf, tab.peerName);
        showToast(`Grabación guardada: Videos\\Costamed Remote\\${saved.fileName}`);
      } catch (err) {
        showToast("Error guardando grabación: " + (err?.message || ""));
      } finally {
        tab.recordedChunks = [];
        tab.recorder = null;
        if (activeViewerPeerId === tab.peerId) updateRecordButton(tab);
        resolve();
      }
    };
    rec.stop();
  });
}

// ---------- Viewer Input Capture ----------
function scheduleMouseMove(nx, ny) {
  // Skip near-identical sub-pixel moves to reduce CPU & UDP load on high-DPI mice
  if (Math.abs(nx - lastSentMousePos.x) < 0.0005 && Math.abs(ny - lastSentMousePos.y) < 0.0005) {
    return;
  }
  pendingMouseMove = { nx, ny };
  if (mouseMoveRaf) return;
  mouseMoveRaf = requestAnimationFrame(() => {
    mouseMoveRaf = null;
    const tab = getActiveTab();
    if (pendingMouseMove && tab && tab.session && !tab.whiteboardActive) {
      lastSentMousePos = { x: pendingMouseMove.nx, y: pendingMouseMove.ny };
      tab.session.sendMouseMove(pendingMouseMove.nx, pendingMouseMove.ny);
      pendingMouseMove = null;
    }
  });
}

elRemoteVideo.addEventListener("mousemove", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.session || tab.whiteboardActive) return;
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  scheduleMouseMove(coords.x, coords.y);
});

elRemoteVideo.addEventListener("mousedown", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.session || tab.whiteboardActive) return;
  e.preventDefault();
  elRemoteVideo.focus();
  if (tab.kbCapture) api.setViewerKeyboardHook(true);
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  tab.session.sendReliable({ t: "md", b: e.button, x: coords.x, y: coords.y });
});

elRemoteVideo.addEventListener("mouseup", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.session || tab.whiteboardActive) return;
  e.preventDefault();
  const coords = getNormalizedVideoCoords(elRemoteVideo, e.clientX, e.clientY);
  if (!coords) return;
  tab.session.sendReliable({ t: "mu", b: e.button, x: coords.x, y: coords.y });
});

elRemoteVideo.addEventListener("contextmenu", (e) => {
  if (getActiveTab()) e.preventDefault();
});

elRemoteVideo.addEventListener(
  "wheel",
  (e) => {
    const tab = getActiveTab();
    if (!tab || !tab.session || tab.whiteboardActive) return;
    e.preventDefault();
    const dy = e.deltaY !== 0 ? Math.round(-Math.sign(e.deltaY) * Math.min(360, Math.max(120, Math.abs(e.deltaY)))) : 0;
    const dx = e.deltaX !== 0 ? Math.round(Math.sign(e.deltaX) * 120) : 0;
    tab.session.sendReliable({ t: "mw", dy, dx });
  },
  { passive: false }
);

function isTypingInLocalInput() {
  const tag = document.activeElement?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

window.addEventListener("keydown", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.session || elViewerOverlay.classList.contains("hidden")) return;
  if (isTypingInLocalInput()) return;

  e.preventDefault();
  e.stopPropagation();

  const mapped = mapKeyEventToInput(e, true);
  if (!mapped) return;
  if (mapped.t === "kd" && isModifierVk(mapped.vk)) {
    pressedModifierVks.add(mapped.vk);
  }
  tab.session.sendReliable(mapped);
});

window.addEventListener("keyup", (e) => {
  const tab = getActiveTab();
  if (!tab || !tab.session || elViewerOverlay.classList.contains("hidden")) return;
  if (isTypingInLocalInput()) return;

  e.preventDefault();
  e.stopPropagation();

  const mapped = mapKeyEventToInput(e, false);
  if (!mapped) return;
  if (mapped.t === "ku" && isModifierVk(mapped.vk)) {
    pressedModifierVks.delete(mapped.vk);
  }
  tab.session.sendReliable(mapped);
});

window.addEventListener("blur", () => {
  releaseHeldModifiers();
});

// ---------- Recent Connections & Favorites Grid ----------
function renderHistoryGrid() {
  const filtered = historyFilter === "fav" ? historyItems.filter((i) => i.favorite) : historyItems;
  elHistorySection.classList.toggle("hidden", historyItems.length === 0);
  elHistoryCount.textContent = `${filtered.length} ${filtered.length === 1 ? "equipo" : "equipos"}`;
  elHistoryGrid.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "muted-text";
    empty.textContent = historyFilter === "fav" ? "No tienes equipos marcados como favoritos." : "Sin conexiones recientes.";
    elHistoryGrid.appendChild(empty);
    return;
  }

  for (const item of filtered) {
    const card = document.createElement("div");
    card.className = "history-card";

    const top = document.createElement("div");
    top.className = "history-card-top";

    const av = document.createElement("div");
    av.className = "avatar-box avatar-md";
    renderAvatarInto(av, item.avatar, item.alias || item.name);

    const meta = document.createElement("div");
    meta.className = "history-card-meta";
    const title = document.createElement("div");
    title.className = "history-card-title";
    title.textContent = item.alias || item.name || "Equipo remoto";
    const subId = document.createElement("div");
    subId.className = "history-card-id";
    subId.textContent = formatId(item.id);
    meta.appendChild(title);
    meta.appendChild(subId);

    top.appendChild(av);
    top.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "history-card-actions";

    const btnConn = document.createElement("button");
    btnConn.type = "button";
    btnConn.className = "btn btn-primary btn-sm";
    btnConn.textContent = "Conectar";
    btnConn.addEventListener("click", () => startOutboundConnection(item.id));

    const icons = document.createElement("div");
    icons.className = "history-icon-actions";

    const btnFav = document.createElement("button");
    btnFav.type = "button";
    btnFav.className = "hist-mini-btn" + (item.favorite ? " fav" : "");
    btnFav.textContent = item.favorite ? "★" : "☆";
    btnFav.title = item.favorite ? "Quitar de favoritos" : "Agregar a favoritos";
    btnFav.addEventListener("click", async () => {
      historyItems = await api.historyToggleFav(item.id);
      renderHistoryGrid();
    });

    const btnRename = document.createElement("button");
    btnRename.type = "button";
    btnRename.className = "hist-mini-btn";
    btnRename.textContent = "✎";
    btnRename.title = "Poner alias";
    btnRename.addEventListener("click", () => {
      aliasEditingId = item.id;
      elAliasSub.textContent = `Equipo ${formatId(item.id)} (${item.name})`;
      elInputAliasName.value = item.alias || "";
      elAliasModal.classList.remove("hidden");
      setTimeout(() => elInputAliasName.focus(), 30);
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "hist-mini-btn";
    btnDel.textContent = "×";
    btnDel.title = "Eliminar";
    btnDel.addEventListener("click", async () => {
      historyItems = await api.historyRemove(item.id);
      renderHistoryGrid();
    });

    icons.appendChild(btnFav);
    icons.appendChild(btnRename);
    icons.appendChild(btnDel);

    actions.appendChild(btnConn);
    actions.appendChild(icons);

    card.appendChild(top);
    card.appendChild(actions);
    elHistoryGrid.appendChild(card);
  }
}

elBtnHistAll.addEventListener("click", () => {
  historyFilter = "all";
  elBtnHistAll.classList.add("active");
  elBtnHistFav.classList.remove("active");
  renderHistoryGrid();
});

elBtnHistFav.addEventListener("click", () => {
  historyFilter = "fav";
  elBtnHistFav.classList.add("active");
  elBtnHistAll.classList.remove("active");
  renderHistoryGrid();
});

const closeAliasModal = () => {
  aliasEditingId = null;
  elAliasModal.classList.add("hidden");
};
document.getElementById("btn-close-alias-modal").addEventListener("click", closeAliasModal);
document.getElementById("btn-alias-cancel").addEventListener("click", closeAliasModal);
elAliasForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!aliasEditingId) return;
  historyItems = await api.historySetAlias(aliasEditingId, elInputAliasName.value);
  closeAliasModal();
  renderHistoryGrid();
});

// ---------- Outbound Connection Helper ----------
function startOutboundConnection(rawId) {
  const targetId = normalizeId(rawId);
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
  if (viewerTabs.has(targetId)) {
    switchToViewerTab(targetId);
    return;
  }

  elInputRemoteId.value = formatId(targetId);
  pendingOutboundTarget = targetId;
  elBtnConnect.disabled = true;
  setFeedback(`Conectando con ${formatId(targetId)}...`, "info");

  sendSignal({
    type: "connect-request",
    targetId,
    pin: "",
  });
}

// ---------- UI Event Wiring ----------
elTabHomeBtn.addEventListener("click", switchToHomeView);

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
  showToast("Generando nuevo ID de equipo...");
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
  startOutboundConnection(elInputRemoteId.value);
});

elInputModalPin.addEventListener("input", () => {
  elInputModalPin.value = elInputModalPin.value.replace(/\D/g, "").slice(0, 12);
});

elPinModalForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!pendingOutboundTarget) return;
  const pin = elInputModalPin.value.replace(/\D/g, "").trim();
  if (!pin) {
    elPinModalError.textContent = "Ingresa los dígitos del PIN o contraseña, o pulsa 'Pedir permiso sin PIN'.";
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

elBtnPinAskApproval.addEventListener("click", () => {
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
  api.securityAuditLog({
    type: "accepted",
    peerId: pendingIncoming.fromId,
    peerName: pendingIncoming.fromName,
    summary: "Aceptado manualmente por el usuario",
  });
  await acceptIncomingConnection(pendingIncoming);
});

document.getElementById("btn-reject-incoming").addEventListener("click", () => {
  if (!pendingIncoming) return;
  api.securityAuditLog({
    type: "rejected",
    peerId: pendingIncoming.fromId,
    peerName: pendingIncoming.fromName,
    summary: "Rechazado manualmente por el usuario",
  });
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
  if (activeViewerPeerId) closeViewerTab(activeViewerPeerId, true);
});

elBtnViewerKbLock.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.kbCapture = !tab.kbCapture;
  updateViewerKbLockButton(tab);
  api.setViewerKeyboardHook(tab.kbCapture);
  elRemoteVideo.focus();
  showToast(tab.kbCapture ? "Atajos de Windows (Win+R, Alt+Tab) dirigidos al equipo remoto" : "Captura de atajos pausada");
});

elBtnViewerLockRemote.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab || !tab.session) return;
  tab.session.sendReliable({ t: "lock-local", locked: !tab.remoteLocked });
  elRemoteVideo.focus();
});

elBtnViewerWb.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.whiteboardActive = !tab.whiteboardActive;
  if (!tab.whiteboardActive) {
    clearLocalWbCanvas();
    tab.session?.sendReliable({ t: "wb", op: "close" });
  }
  syncActiveViewerUI();
});

elBtnViewerChat.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.chatOpen = !tab.chatOpen;
  if (tab.chatOpen) {
    tab.filesOpen = false;
    tab.unreadChat = 0;
  }
  syncActiveViewerUI();
  renderSessionTabBar();
  if (tab.chatOpen) setTimeout(() => elChatInput.focus(), 40);
});

document.getElementById("btn-close-chat-drawer").addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.chatOpen = false;
  syncActiveViewerUI();
});

elBtnViewerFiles.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.filesOpen = !tab.filesOpen;
  if (tab.filesOpen) tab.chatOpen = false;
  syncActiveViewerUI();
});

document.getElementById("btn-close-files-drawer").addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.filesOpen = false;
  syncActiveViewerUI();
});

elBtnViewerRecord.addEventListener("click", async () => {
  const tab = getActiveTab();
  if (!tab) return;
  if (tab.recorder && tab.recorder.state === "recording") {
    await stopTabRecording(tab);
  } else {
    startTabRecording(tab);
  }
});

elBtnViewerMute.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.muted = !tab.muted;
  applyViewerAudioOutput(tab);
  elRemoteVideo.focus();
});

document.getElementById("btn-viewer-fullscreen").addEventListener("click", async () => {
  await api.toggleFullscreen();
  elRemoteVideo.focus();
});

elViewerQuality.addEventListener("change", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.quality = elViewerQuality.value;
  tab.session?.sendReliable({ t: "set-quality", preset: tab.quality });
  elRemoteVideo.focus();
});

elBtnViewerActions.addEventListener("click", (e) => {
  e.stopPropagation();
  elViewerActionsMenu.classList.toggle("hidden");
});

document.addEventListener("click", () => {
  elViewerActionsMenu.classList.add("hidden");
});

elBtnViewerScale.addEventListener("click", () => {
  const tab = getActiveTab();
  if (!tab) return;
  tab.scaleNative = !tab.scaleNative;
  applyViewerScaleMode(tab);
  elRemoteVideo.focus();
});

document.querySelectorAll("[data-combo]").forEach((btn) => {
  btn.addEventListener("click", () => {
    elViewerActionsMenu.classList.add("hidden");
    getActiveTab()?.session?.sendReliable({ t: "combo", name: btn.dataset.combo });
    elRemoteVideo.focus();
  });
});

// ---------- Weekly ID Expiry ----------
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
  for (const peerId of Array.from(viewerTabs.keys())) {
    closeViewerTab(peerId, true);
  }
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
    elGenAppVersion.textContent = `Costamed Remote v${state.currentVersion || "1.0.5"}`;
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
    if (updateState.isPackaged) installOnDownloadComplete = true;
    await api.updaterDownload();
    return;
  }
  bannerDismissedForVersion = null;
  await api.updaterCheck();
}

elBtnUpdPrimary.addEventListener("click", handlePrimaryUpdateAction);
elBtnBannerAction.addEventListener("click", handlePrimaryUpdateAction);
elBtnBannerDismiss.addEventListener("click", () => {
  cancelAutoInstallCountdown();
  if (updateState?.latestVersion) bannerDismissedForVersion = updateState.latestVersion;
  elUpdateBanner.classList.add("hidden");
});

// ---------- Settings View (Seguridad, Privacidad, Sonido, General) ----------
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
  if (tabName === "audio") refreshAudioDeviceLists();
}

function getInitials(name) {
  const clean = String(name || "U").trim();
  const parts = clean.split(/[\s.-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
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
  elDeviceSubtitle.textContent = `${profileSettings.displayName} · v${sysInfo.version || "1.0.5"}`;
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
  elPrivCustomNameInput.disabled = prof.nameMode !== "custom";
  elBtnPrivSaveName.disabled = prof.nameMode !== "custom";
  elPrivAvatarNone.checked = prof.avatarMode !== "custom";
  elPrivAvatarCustom.checked = prof.avatarMode === "custom";
  elBtnPrivClearAvatar.classList.toggle("hidden", !prof.customAvatarDataUrl);
  renderAvatarInto(elPrivAvatarPreview, prof.avatarDataUrl, prof.displayName);
  elPrivPreviewName.textContent = prof.displayName;
}

function getSelectedProfileObj() {
  const list = securitySettings?.profiles || [];
  return list.find((p) => p.id === selectedProfileId) || list[0] || null;
}

function renderSecuritySettings(cfg) {
  if (!cfg) return;
  securitySettings = cfg;

  elSecIntAlways.checked = cfg.interactiveAccess === "always";
  elSecIntVisible.checked = cfg.interactiveAccess === "visible-only";
  elSecIntNever.checked = cfg.interactiveAccess === "never";

  // Populate Permission Profile dropdown (+ Añadir perfil...)
  const profiles = Array.isArray(cfg.profiles) ? cfg.profiles : [];
  if (!profiles.some((p) => p.id === selectedProfileId)) {
    selectedProfileId = profiles[0]?.id || "default";
  }

  elSecProfileSelect.innerHTML = "";
  for (const p of profiles) {
    const opt = document.createElement("option");
    opt.value = p.id;
    const badge = p.unattendedEnabled && p.hasPassword ? " · Contraseña activa" : "";
    opt.textContent = `${p.name}${badge}`;
    if (p.id === selectedProfileId) opt.selected = true;
    elSecProfileSelect.appendChild(opt);
  }
  const addOpt = document.createElement("option");
  addOpt.value = "__add__";
  addOpt.textContent = "+ Añadir perfil...";
  elSecProfileSelect.appendChild(addOpt);

  const prof = getSelectedProfileObj();
  if (prof) {
    elBtnSecDeleteProfile.classList.toggle("hidden", Boolean(prof.builtin));
    elSecProfileEnabledRow.classList.toggle("hidden", prof.id === "default");
    elSecProfileEnabled.checked = Boolean(prof.enabled);

    elSecUnattended.checked = Boolean(prof.unattendedEnabled);
    elSecPwStatus.textContent = prof.hasPassword
      ? `Contraseña numérica activa para "${prof.name}"`
      : `Sin contraseña asignada a "${prof.name}"`;
    elBtnSecTogglePw.textContent = prof.hasPassword ? "Cambiar contraseña..." : "Establecer contraseña...";
    elBtnSecClearPw.classList.toggle("hidden", !prof.hasPassword);

    const perms = prof.permissions || {};
    elSecAllowInput.checked = Boolean(perms.allowInputControl);
    elSecAllowShortcuts.checked = Boolean(perms.allowSystemShortcuts);
    elSecAllowShortcuts.disabled = !perms.allowInputControl;
    elSecAllowClipboard.checked = perms.allowClipboardSync !== false;
    elSecAllowFiles.checked = perms.allowFileTransfer !== false;
    elSecAllowWhiteboard.checked = perms.allowWhiteboard !== false;
    elSecAllowBlockLocal.checked = perms.allowBlockLocalInput !== false;
    elSecLockDisconnect.checked = Boolean(perms.lockWindowsOnDisconnect);
  }

  elSecRotatePin.checked = cfg.rotatePinAfterSession !== false;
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
      renderSecuritySettings(await api.securityUpdate({ whitelistEntries: next }));
    });
    li.appendChild(span);
    li.appendChild(delBtn);
    elSecWhitelistList.appendChild(li);
  });
}

function renderElevationStatus() {
  elGenElevationStatus.textContent = sysInfo.isAdmin
    ? "Ejecutando como Administrador (UAC habilitado)"
    : "Usuario estándar (sin control sobre ventanas UAC)";
  elBtnGenRestartAdmin.classList.toggle("hidden", Boolean(sysInfo.isAdmin));
  elBtnGenToggleService.textContent = sysInfo.elevatedServiceInstalled
    ? "Quitar servicio elevado"
    : "Instalar servicio elevado";
}

function renderAuditLog(entries) {
  if (!elSecAuditList) return;
  elSecAuditList.innerHTML = "";
  if (!entries || !entries.length) {
    const empty = document.createElement("li");
    empty.className = "whitelist-empty";
    empty.textContent = "Sin eventos registrados todavía.";
    elSecAuditList.appendChild(empty);
    return;
  }

  for (const item of entries) {
    const li = document.createElement("li");
    li.className = "audit-item" + (item.type === "rejected" || item.type === "auth_failed" ? " warn" : "");

    const text = document.createElement("span");
    const who = item.peerName ? `${item.peerName} (${formatId(item.peerId)}) — ` : "";
    text.textContent = `${who}${item.summary}`;

    const time = document.createElement("span");
    time.className = "audit-time";
    try {
      time.textContent = new Date(item.ts).toLocaleString("es-MX", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      time.textContent = "";
    }

    li.appendChild(text);
    li.appendChild(time);
    elSecAuditList.appendChild(li);
  }
}

elBtnOpenSettings.addEventListener("click", async () => {
  const opening = elSettingsView.classList.contains("hidden");
  if (opening) {
    const [cfg, prof, info, audit] = await Promise.all([
      api.securityGet(),
      api.profileGet(),
      api.getSystemInfo(),
      api.securityAuditGet(40),
    ]);
    sysInfo = info;
    renderSecuritySettings(cfg);
    renderProfileSettings(prof);
    renderAudioSettings();
    renderElevationStatus();
    renderAuditLog(audit);
    refreshAudioDeviceLists();
  }
  toggleSettingsView(opening);
});

document.getElementById("btn-settings-back").addEventListener("click", () => toggleSettingsView(false));
document.querySelectorAll(".settings-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchSettingsTab(btn.dataset.tab));
});

[elSecIntAlways, elSecIntVisible, elSecIntNever].forEach((radio) => {
  radio.addEventListener("change", async () => {
    if (radio.checked) renderSecuritySettings(await api.securityUpdate({ interactiveAccess: radio.value }));
  });
});

function openProfilePasswordModal() {
  const prof = getSelectedProfileObj();
  if (!prof) return;
  elProfilePwTitle.textContent = `Contraseña — ${prof.name}`;
  elSecPwInput.value = "";
  elSecPwConfirm.value = "";
  elSecPwError.classList.add("hidden");
  elProfilePwModal.classList.remove("hidden");
  setTimeout(() => elSecPwInput.focus(), 30);
}

function closeProfilePasswordModal() {
  elProfilePwModal.classList.add("hidden");
  elSecPwError.classList.add("hidden");
  elSecPwInput.value = "";
  elSecPwConfirm.value = "";
}

function closeNewProfileModal() {
  elNewProfileModal.classList.add("hidden");
  elNewProfileError.classList.add("hidden");
  elInputNewProfileName.value = "";
  elSecProfileSelect.value = selectedProfileId;
}

elSecProfileSelect.addEventListener("change", () => {
  if (elSecProfileSelect.value === "__add__") {
    elNewProfileError.classList.add("hidden");
    elInputNewProfileName.value = "";
    elNewProfileModal.classList.remove("hidden");
    setTimeout(() => elInputNewProfileName.focus(), 30);
    return;
  }
  selectedProfileId = elSecProfileSelect.value;
  renderSecuritySettings(securitySettings);
});

elBtnSecDeleteProfile.addEventListener("click", async () => {
  const prof = getSelectedProfileObj();
  if (!prof || prof.builtin) return;
  const updated = await api.securityProfileDelete(prof.id);
  selectedProfileId = "default";
  renderSecuritySettings(updated);
  showToast(`Perfil "${prof.name}" eliminado`);
});

elSecProfileEnabled.addEventListener("change", async () => {
  const prof = getSelectedProfileObj();
  if (!prof) return;
  renderSecuritySettings(await api.securityProfileUpdate(prof.id, { enabled: elSecProfileEnabled.checked }));
});

elSecUnattended.addEventListener("change", async () => {
  const prof = getSelectedProfileObj();
  if (!prof) return;
  if (elSecUnattended.checked && !prof.hasPassword) {
    elSecUnattended.checked = false;
    openProfilePasswordModal();
    return;
  }
  renderSecuritySettings(await api.securityProfileUpdate(prof.id, { unattendedEnabled: elSecUnattended.checked }));
});

elBtnSecTogglePw.addEventListener("click", openProfilePasswordModal);
document.getElementById("btn-sec-cancel-pw").addEventListener("click", closeProfilePasswordModal);
document.getElementById("btn-close-profile-pw").addEventListener("click", closeProfilePasswordModal);

// Digits-only enforcement + disable copying password fields (matching AnyDesk security)
[elSecPwInput, elSecPwConfirm].forEach((inp) => {
  inp.addEventListener("input", () => {
    inp.value = inp.value.replace(/\D/g, "").slice(0, 12);
  });
  inp.addEventListener("copy", (e) => {
    e.preventDefault();
    showToast("No permitido copiar el campo de contraseña");
  });
});

elProfilePwForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const prof = getSelectedProfileObj();
  if (!prof) return;
  const p1 = elSecPwInput.value.replace(/\D/g, "").trim();
  const p2 = elSecPwConfirm.value.replace(/\D/g, "").trim();
  if (!/^\d{6,12}$/.test(p1)) {
    elSecPwError.textContent = "Ingresa solo dígitos (entre 6 y 12 números).";
    elSecPwError.classList.remove("hidden");
    return;
  }
  if (p1 !== p2) {
    elSecPwError.textContent = "Las contraseñas no coinciden.";
    elSecPwError.classList.remove("hidden");
    return;
  }
  try {
    renderSecuritySettings(await api.securityProfileSetPassword(prof.id, p1));
    closeProfilePasswordModal();
    showToast(`Contraseña permanente guardada para "${prof.name}"`);
  } catch (err) {
    elSecPwError.textContent = err?.message || "No se pudo guardar la contraseña.";
    elSecPwError.classList.remove("hidden");
  }
});

elBtnSecClearPw.addEventListener("click", async () => {
  const prof = getSelectedProfileObj();
  if (!prof) return;
  renderSecuritySettings(await api.securityProfileClearPassword(prof.id));
  showToast(`Contraseña eliminada de "${prof.name}"`);
});

document.getElementById("btn-cancel-new-profile").addEventListener("click", closeNewProfileModal);
document.getElementById("btn-close-new-profile").addEventListener("click", closeNewProfileModal);

elNewProfileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = elInputNewProfileName.value.trim();
  if (name.length < 2) {
    elNewProfileError.textContent = "Escribe un nombre de al menos 2 caracteres.";
    elNewProfileError.classList.remove("hidden");
    return;
  }
  try {
    const res = await api.securityProfileCreate(name);
    selectedProfileId = res.createdId;
    closeNewProfileModal();
    renderSecuritySettings(res.settings);
    showToast(`Perfil "${name}" creado`);
  } catch (err) {
    elNewProfileError.textContent = err?.message || "No se pudo crear el perfil.";
    elNewProfileError.classList.remove("hidden");
  }
});

async function updateSelectedProfilePerm(patch) {
  const prof = getSelectedProfileObj();
  if (!prof) return;
  renderSecuritySettings(await api.securityProfileUpdate(prof.id, { permissions: patch }));
}

elSecAllowInput.addEventListener("change", () => updateSelectedProfilePerm({ allowInputControl: elSecAllowInput.checked }));
elSecAllowShortcuts.addEventListener("change", () => updateSelectedProfilePerm({ allowSystemShortcuts: elSecAllowShortcuts.checked }));
elSecAllowClipboard.addEventListener("change", () => updateSelectedProfilePerm({ allowClipboardSync: elSecAllowClipboard.checked }));
elSecAllowFiles.addEventListener("change", () => updateSelectedProfilePerm({ allowFileTransfer: elSecAllowFiles.checked }));
elSecAllowWhiteboard.addEventListener("change", () => updateSelectedProfilePerm({ allowWhiteboard: elSecAllowWhiteboard.checked }));
elSecAllowBlockLocal.addEventListener("change", () => updateSelectedProfilePerm({ allowBlockLocalInput: elSecAllowBlockLocal.checked }));
elSecLockDisconnect.addEventListener("change", () => updateSelectedProfilePerm({ lockWindowsOnDisconnect: elSecLockDisconnect.checked }));

elSecRotatePin.addEventListener("change", async () => renderSecuritySettings(await api.securityUpdate({ rotatePinAfterSession: elSecRotatePin.checked })));
elSecRegenIdDisconnect.addEventListener("change", async () => renderSecuritySettings(await api.securityUpdate({ regenerateIdOnDisconnect: elSecRegenIdDisconnect.checked })));
elSecWhitelistEnabled.addEventListener("change", async () => renderSecuritySettings(await api.securityUpdate({ whitelistEnabled: elSecWhitelistEnabled.checked })));

async function addWhitelistEntry() {
  const val = elSecWhitelistInput.value.trim();
  if (!val) return;
  const next = [...(securitySettings?.whitelistEntries || []), val];
  elSecWhitelistInput.value = "";
  renderSecuritySettings(await api.securityUpdate({ whitelistEntries: next }));
}
document.getElementById("btn-sec-whitelist-add").addEventListener("click", addWhitelistEntry);
elSecWhitelistInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addWhitelistEntry();
  }
});

elSecIdleEnabled.addEventListener("change", async () => renderSecuritySettings(await api.securityUpdate({ idleDisconnectEnabled: elSecIdleEnabled.checked })));
document.getElementById("btn-sec-idle-apply").addEventListener("click", async () => {
  const mins = Math.max(1, Math.min(240, Math.round(Number(elSecIdleMinutes.value) || 10)));
  renderSecuritySettings(await api.securityUpdate({ idleDisconnectMinutes: mins }));
  showToast(`Límite de inactividad: ${mins} min`);
});

document.getElementById("btn-sec-audit-clear").addEventListener("click", async () => {
  const cleared = await api.securityAuditClear();
  renderAuditLog(cleared);
  showToast("Registro de accesos limpiado");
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
  renderUpdateState(await api.updaterSetMode(mode));
});

elBtnGenRestartAdmin.addEventListener("click", () => {
  api.elevationRestartAsAdmin();
});

elBtnGenToggleService.addEventListener("click", async () => {
  const res = await api.elevationToggleService(!sysInfo.elevatedServiceInstalled);
  sysInfo.elevatedServiceInstalled = Boolean(res.installed);
  renderElevationStatus();
  showToast(sysInfo.elevatedServiceInstalled ? "Servicio elevado instalado para soporte UAC" : "Servicio elevado desinstalado");
});

// Privacy Tab Wiring
[elPrivNameRandom, elPrivNameSystem, elPrivNameCustom].forEach((radio) => {
  radio.addEventListener("change", async () => {
    if (!radio.checked) return;
    renderProfileSettings(await api.profileUpdate({ nameMode: radio.value }));
    syncProfileWithServerAndHeader();
    if (radio.value === "custom") elPrivCustomNameInput.focus();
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
  renderProfileSettings(await api.profileUpdate({ nameMode: "custom", customName: val }));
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
  renderProfileSettings(await api.profileUpdate({ avatarMode: "none" }));
  syncProfileWithServerAndHeader();
});

elPrivAvatarCustom.addEventListener("change", async () => {
  if (!elPrivAvatarCustom.checked) return;
  if (!profileSettings?.customAvatarDataUrl) {
    await pickProfileAvatar();
    return;
  }
  renderProfileSettings(await api.profileUpdate({ avatarMode: "custom" }));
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
  renderProfileSettings(await api.profileUpdate({ clearCustomAvatar: true }));
  syncProfileWithServerAndHeader();
  showToast("Foto de perfil eliminada");
});

// Audio Tab Helpers & Event Wiring
function updateViewerMuteButton(tab) {
  const muted = Boolean(tab?.muted) || audioSettings.volume === 0;
  elBtnViewerMute.textContent = muted ? "🔇" : "🔊";
  elBtnViewerMute.title = muted ? "Activar sonido remoto" : "Silenciar sonido remoto";
}

async function applyViewerAudioOutput(tab = getActiveTab()) {
  const shouldMute = Boolean(tab?.muted) || audioSettings.volume === 0;
  elRemoteVideo.muted = shouldMute;
  elRemoteVideo.volume = Math.max(0, Math.min(1, (audioSettings.volume || 0) / 100));
  updateViewerMuteButton(tab);

  if (typeof elRemoteVideo.setSinkId === "function") {
    const sinkId =
      audioSettings.playbackMode === "device" && audioSettings.playbackDeviceId
        ? audioSettings.playbackDeviceId
        : "default";
    try {
      await elRemoteVideo.setSinkId(sinkId);
    } catch {}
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
      if (!audioSettings.transmitDeviceId && inputs[0]) audioSettings.transmitDeviceId = inputs[0].deviceId;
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
      if (!audioSettings.playbackDeviceId && outputs[0]) audioSettings.playbackDeviceId = outputs[0].deviceId;
    }
  } catch {}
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
    const tab = getActiveTab();
    if (tab) tab.muted = audioSettings.playbackMode === "off";
    saveAudioSettings();
    renderAudioSettings();
    applyViewerAudioOutput(tab);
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
  elGenAppVersion.textContent = `Costamed Remote v${sysInfo.version || "1.0.5"}`;
  elGenAutoStart.checked = Boolean(sysInfo.autoStart);
  elGenAutoStart.disabled = !sysInfo.isPackaged;
  renderElevationStatus();

  elMyPin.textContent = myPin;
  const savedPinPref = localStorage.getItem("costamed.pinEnabled");
  if (savedPinPref !== null) elChkAutoPin.checked = savedPinPref === "1";

  saveAudioSettings();
  renderAudioSettings();

  const [secCfg, profCfg, hist] = await Promise.all([api.securityGet(), api.profileGet(), api.historyList()]);
  renderSecuritySettings(secCfg);
  renderProfileSettings(profCfg);
  historyItems = hist || [];
  renderHistoryGrid();
  elDeviceSubtitle.textContent = `${profCfg.displayName} · v${sysInfo.version || "1.0.5"}`;

  serverUrl = sysInfo.defaultServerUrl || "wss://costamed-remote-signaling.onrender.com";

  api.onUpdateStatus((state) => renderUpdateState(state));
  api.onHookKey((evt) => {
    const tab = getActiveTab();
    if (!tab || !tab.session || !tab.kbCapture || elViewerOverlay.classList.contains("hidden")) return;
    if (isTypingInLocalInput()) return;
    if (evt.t === "kd" && isModifierVk(evt.vk)) pressedModifierVks.add(evt.vk);
    else if (evt.t === "ku" && isModifierVk(evt.vk)) pressedModifierVks.delete(evt.vk);
    tab.session.sendReliable(evt);
  });

  // Wire Host Floating HUD events
  api.onHostHudChatOutgoing((text) => {
    if (!hostSession) return;
    hostSession.sendReliable({ t: "chat", sender: profileSettings?.displayName || "Anfitrión", text });
  });
  api.onHostHudDisconnect(() => {
    closeHostSession(true);
    showToast("Sesión finalizada");
  });
  api.onHostLockEscaped(() => {
    hostSession?.sendReliable({ t: "lock-local-state", locked: false });
    showToast("Teclado y ratón desbloqueados (Esc × 3)");
  });

  const initialUpdate = await api.updaterGetState();
  renderUpdateState(initialUpdate);

  await detectLocalDisplaysAndSelectPrimary();
  startWeeklyIdRotationMonitor();
  connectSignaling();
}

init();
