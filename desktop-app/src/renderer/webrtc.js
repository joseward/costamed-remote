// Ultra-low-latency WebRTC Peer Engine for Costamed Remote
// Supports hardware-accelerated video, WASAPI audio, dual input channels, P2P file transfer, and auto ICE restart.

export const QUALITY_PRESETS = {
  auto: {
    label: "Adaptativo (Recomendado)",
    maxBitrate: 5_500_000,
    maxFramerate: 60,
    maxWidth: 1920,
    maxHeight: 1080,
    scaleResolutionDownBy: 1,
    contentHint: "motion",
    degradationPreference: "balanced",
  },
  "low-latency": {
    label: "Ultra Baja Latencia (60 FPS)",
    maxBitrate: 4_500_000,
    maxFramerate: 60,
    maxWidth: 1920,
    maxHeight: 1080,
    scaleResolutionDownBy: 1,
    contentHint: "motion",
    degradationPreference: "maintain-framerate",
  },
  balanced: {
    label: "Equilibrado (60 FPS HD)",
    maxBitrate: 7_500_000,
    maxFramerate: 60,
    maxWidth: 1920,
    maxHeight: 1080,
    scaleResolutionDownBy: 1,
    contentHint: "motion",
    degradationPreference: "balanced",
  },
  sharp: {
    label: "Alta Nitidez (Texto/4K)",
    maxBitrate: 12_000_000,
    maxFramerate: 30,
    maxWidth: 3840,
    maxHeight: 2160,
    scaleResolutionDownBy: 1,
    contentHint: "detail",
    degradationPreference: "maintain-resolution",
  },
  "low-bandwidth": {
    label: "Ahorro / Equipos antiguos",
    maxBitrate: 1_500_000,
    maxFramerate: 24,
    maxWidth: 1280,
    maxHeight: 720,
    scaleResolutionDownBy: 1.5,
    contentHint: "motion",
    degradationPreference: "maintain-framerate",
  },
};

function extractDtlsFingerprint(sdpText) {
  const match = String(sdpText || "").match(/a=fingerprint:sha-256\s+([0-9A-Fa-f:]+)/);
  return match ? match[1].replace(/:/g, "").toUpperCase() : "";
}

async function computeSessionSecurityCode(sdpA, sdpB) {
  const fpA = extractDtlsFingerprint(sdpA);
  const fpB = extractDtlsFingerprint(sdpB);
  if (!fpA || !fpB) return "";
  const ordered = [fpA, fpB].sort().join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ordered));
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 3)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  return `${hex.slice(0, 3)}-${hex.slice(3, 6)}`;
}

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

const FILE_CHUNK_SIZE = 32 * 1024; // 32 KB chunks for fast, safe SCTP DataChannel streaming
const MAX_BUFFERED_AMOUNT = 512 * 1024;

function preferHardwareCodecs(transceiver) {
  if (!transceiver || typeof transceiver.setCodecPreferences !== "function") return;
  const caps = RTCRtpSender.getCapabilities?.("video");
  if (!caps || !caps.codecs) return;

  const h264 = [];
  const vp8 = [];
  const rest = [];

  for (const codec of caps.codecs) {
    const mime = (codec.mimeType || "").toLowerCase();
    if (mime === "video/h264") h264.push(codec);
    else if (mime === "video/vp8") vp8.push(codec);
    else rest.push(codec);
  }

  const ordered = [...h264, ...vp8, ...rest];
  if (ordered.length > 0) {
    try {
      transceiver.setCodecPreferences(ordered);
    } catch {
      // Ignore if browser rejects ordering
    }
  }
}

export class RemoteSession {
  constructor({
    role,
    peerId,
    iceServers,
    sendSignal,
    onRemoteStream,
    onControlMessage,
    onFileMessage,
    onStateChange,
    onStats,
  }) {
    this.role = role; // 'host' | 'viewer'
    this.peerId = peerId;
    this.iceServers = Array.isArray(iceServers) && iceServers.length ? iceServers : DEFAULT_ICE_SERVERS;
    this.sendSignal = sendSignal;
    this.onRemoteStream = onRemoteStream;
    this.onControlMessage = onControlMessage;
    this.onFileMessage = onFileMessage;
    this.onStateChange = onStateChange;
    this.onStats = onStats;

    this.pc = null;
    this.localStream = null;
    this.localAudioStream = null;
    this.localAudioTrack = null;
    this.remoteStream = null;
    this.videoSender = null;
    this.audioSender = null;

    this.moveChannel = null;
    this.reliableChannel = null;
    this.fileChannel = null;

    this.pendingIce = [];
    this.remoteDescSet = false;
    this.statsTimer = null;
    this.pingTimer = null;
    this.iceRestartTimer = null;
    this.iceRestartAttempts = 0;

    this.lastBytesReceived = 0;
    this.lastStatsTime = 0;
    this.lastPacketsLost = 0;
    this.lastPacketsReceived = 0;
    this.measuredRttMs = null;
    this.securityCode = "";
    this.adaptiveTier = "high";
    this.adaptiveStableTicks = 0;
    this.closed = false;

    this.incomingFileState = null;
  }

  async initPeerConnection() {
    this.pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      iceCandidatePoolSize: 4,
      bundlePolicy: "max-bundle",
      rtcpMuxPolicy: "require",
    });

    this.pc.onicecandidate = (e) => {
      if (e.candidate && !this.closed) {
        this.sendSignal({
          type: "webrtc-ice",
          targetId: this.peerId,
          candidate: e.candidate,
        });
      }
    };

    this.pc.onconnectionstatechange = () => {
      const state = this.pc?.connectionState || "closed";
      if (state === "connected") {
        this.iceRestartAttempts = 0;
        clearTimeout(this.iceRestartTimer);
      }
      this.onStateChange?.(state);
    };

    this.pc.oniceconnectionstatechange = () => {
      const state = this.pc?.iceConnectionState;
      if (state === "connected" || state === "completed") {
        this.iceRestartAttempts = 0;
        clearTimeout(this.iceRestartTimer);
        this.onStateChange?.("connected");
        return;
      }

      if (state === "disconnected" && !this.closed) {
        this.onStateChange?.("reconnecting");
        clearTimeout(this.iceRestartTimer);
        this.iceRestartTimer = setTimeout(() => {
          if (this.closed || !this.pc) return;
          if (this.pc.iceConnectionState === "disconnected" || this.pc.iceConnectionState === "failed") {
            if (this.role === "host" && this.iceRestartAttempts < 3) {
              this.attemptIceRestart();
            } else if (this.role === "viewer" && this.iceRestartAttempts < 3) {
              this.iceRestartAttempts += 1;
              this.sendReliable({ t: "ice-restart-request" });
            } else {
              this.onStateChange?.("failed");
            }
          }
        }, 2500);
      } else if (state === "failed" && !this.closed) {
        if (this.role === "host" && this.iceRestartAttempts < 3) {
          this.attemptIceRestart();
        } else {
          this.onStateChange?.("failed");
        }
      }
    };

    if (this.role === "viewer") {
      this.remoteStream = new MediaStream();
      this.pc.ontrack = (e) => {
        try {
          if (e.receiver) {
            if ("playoutDelayHint" in e.receiver) e.receiver.playoutDelayHint = 0;
            if ("jitterBufferTarget" in e.receiver) e.receiver.jitterBufferTarget = 0;
          }
        } catch {
          // ignore
        }

        if (!this.remoteStream.getTrackById(e.track.id)) {
          this.remoteStream.addTrack(e.track);
        }
        this.onRemoteStream?.(this.remoteStream);
      };

      this.pc.ondatachannel = (e) => {
        const ch = e.channel;
        if (ch.label === "input-move") {
          this.moveChannel = ch;
          this.setupDataChannel(ch);
        } else if (ch.label === "file-transfer") {
          this.fileChannel = ch;
          this.setupFileChannel(ch);
        } else {
          this.reliableChannel = ch;
          this.setupDataChannel(ch);
        }
      };
    } else {
      // Host creates all 3 channels cleanly before creating Offer
      this.moveChannel = this.pc.createDataChannel("input-move", {
        ordered: false,
        maxRetransmits: 0,
      });

      this.reliableChannel = this.pc.createDataChannel("input-reliable", {
        ordered: true,
      });

      this.fileChannel = this.pc.createDataChannel("file-transfer", {
        ordered: true,
      });

      this.setupDataChannel(this.moveChannel);
      this.setupDataChannel(this.reliableChannel);
      this.setupFileChannel(this.fileChannel);
    }
  }

  async attemptIceRestart() {
    if (this.closed || !this.pc) return;
    this.iceRestartAttempts += 1;
    this.onStateChange?.("reconnecting");
    try {
      const offer = await this.pc.createOffer({ iceRestart: true });
      await this.pc.setLocalDescription(offer);
      this.sendSignal({
        type: "webrtc-offer",
        targetId: this.peerId,
        sdp: this.pc.localDescription,
      });
    } catch (err) {
      console.warn("[WebRTC] Error en ICE restart:", err.message);
    }
  }

  setupDataChannel(ch) {
    ch.onopen = () => {
      if (ch.label === "input-reliable") {
        if (this.role === "viewer") {
          this.startStatsAndPing();
        } else {
          this.onControlMessage?.({ type: "channel-open" });
        }
      }
    };

    ch.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }

      if (msg.t === "ping") {
        this.sendReliable({ t: "pong", ts: msg.ts });
        return;
      }
      if (msg.t === "pong") {
        this.measuredRttMs = Math.max(1, Math.round(performance.now() - msg.ts));
        return;
      }
      if (msg.t === "ice-restart-request" && this.role === "host") {
        this.attemptIceRestart();
        return;
      }

      this.onControlMessage?.(msg);
    };
  }

  setupFileChannel(ch) {
    ch.binaryType = "arraybuffer";
    ch.bufferedAmountLowThreshold = 128 * 1024;

    ch.onmessage = (e) => {
      if (typeof e.data === "string") {
        let meta;
        try {
          meta = JSON.parse(e.data);
        } catch {
          return;
        }
        this.onFileMessage?.({ kind: "meta", meta });
      } else if (e.data instanceof ArrayBuffer) {
        this.onFileMessage?.({ kind: "chunk", data: new Uint8Array(e.data) });
      }
    };
  }

  async waitForFileChannelBuffer() {
    const ch = this.fileChannel;
    if (!ch || ch.readyState !== "open") throw new Error("Canal de archivos no disponible.");
    if (ch.bufferedAmount <= MAX_BUFFERED_AMOUNT) return;
    await new Promise((resolve, reject) => {
      const onLow = () => {
        cleanup();
        resolve();
      };
      const onClose = () => {
        cleanup();
        reject(new Error("Conexión cerrada durante la transferencia."));
      };
      const cleanup = () => {
        ch.removeEventListener("bufferedamountlow", onLow);
        ch.removeEventListener("close", onClose);
      };
      ch.addEventListener("bufferedamountlow", onLow);
      ch.addEventListener("close", onClose);
    });
  }

  async sendFile({ transferId, name, size, path }, readChunkFn, onProgress) {
    if (!this.fileChannel || this.fileChannel.readyState !== "open") {
      throw new Error("El canal de archivos aún no está conectado.");
    }

    this.fileChannel.send(JSON.stringify({ op: "start", transferId, name, size }));
    let offset = 0;

    while (offset < size) {
      if (this.closed || !this.fileChannel || this.fileChannel.readyState !== "open") {
        throw new Error("Transferencia interrumpida.");
      }
      await this.waitForFileChannelBuffer();
      const length = Math.min(FILE_CHUNK_SIZE, size - offset);
      const chunk = await readChunkFn(path, offset, length);
      const u8 = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      this.fileChannel.send(u8);
      offset += u8.byteLength;
      onProgress?.(Math.min(100, Math.round((offset / Math.max(1, size)) * 100)), offset, size);
    }

    this.fileChannel.send(JSON.stringify({ op: "end", transferId, name, size }));
  }

  sendFileMeta(meta) {
    if (this.fileChannel && this.fileChannel.readyState === "open") {
      this.fileChannel.send(JSON.stringify(meta));
    }
  }

  async startAsHost(presetKey = "auto", audioConfig = { transmitMode: "system", transmitDeviceId: "" }) {
    await this.initPeerConnection();
    await this.captureAndAttachScreen(presetKey, audioConfig, true);
  }

  async createAndSendOffer() {
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    this.sendSignal({
      type: "webrtc-offer",
      targetId: this.peerId,
      sdp: this.pc.localDescription,
    });
  }

  async captureAndAttachScreen(presetKey = "auto", audioConfig = null, attachAudio = false) {
    const preset = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS.auto;
    const wantSystemAudio = Boolean(attachAudio && audioConfig && audioConfig.transmitMode === "system");
    const videoConstraints = {
      frameRate: { ideal: preset.maxFramerate, max: 60 },
      width: { max: preset.maxWidth || 1920 },
      height: { max: preset.maxHeight || 1080 },
      cursor: "always",
    };

    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: videoConstraints,
        audio: wantSystemAudio,
      });
    } catch (err) {
      if (wantSystemAudio) {
        console.warn("[WebRTC] Audio loopback no disponible, continuando solo con video:", err.message);
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: videoConstraints,
          audio: false,
        });
      } else {
        throw err;
      }
    }

    const videoTrack = stream.getVideoTracks()[0];
    if ("contentHint" in videoTrack) {
      videoTrack.contentHint = preset.contentHint;
    }

    if (this.localStream) {
      for (const t of this.localStream.getVideoTracks()) t.stop();
      if (attachAudio) {
        for (const t of this.localStream.getAudioTracks()) t.stop();
      }
    }
    this.localStream = stream;

    if (this.videoSender) {
      await this.videoSender.replaceTrack(videoTrack);
    } else {
      this.videoSender = this.pc.addTrack(videoTrack, stream);
      const transceiver = this.pc.getTransceivers().find((t) => t.sender === this.videoSender);
      preferHardwareCodecs(transceiver);
    }

    if (attachAudio && audioConfig && audioConfig.transmitMode !== "off") {
      let audioTrack = null;

      if (audioConfig.transmitMode === "system") {
        audioTrack = stream.getAudioTracks()[0] || null;
      } else if (audioConfig.transmitMode === "device") {
        try {
          const constraints = {
            audio: {
              deviceId: audioConfig.transmitDeviceId ? { exact: audioConfig.transmitDeviceId } : undefined,
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
            video: false,
          };
          this.localAudioStream = await navigator.mediaDevices.getUserMedia(constraints);
          audioTrack = this.localAudioStream.getAudioTracks()[0] || null;
        } catch (err) {
          console.warn("[WebRTC] No se pudo capturar el dispositivo de audio:", err.message);
        }
      }

      if (audioTrack) {
        if (this.localAudioTrack && this.localAudioTrack !== audioTrack) {
          try { this.localAudioTrack.stop(); } catch {}
        }
        this.localAudioTrack = audioTrack;
        if (this.audioSender) {
          await this.audioSender.replaceTrack(audioTrack);
        } else {
          this.audioSender = this.pc.addTrack(audioTrack, this.localAudioStream || stream);
        }
      }
    }

    await this.applyEncodingPreset(presetKey);
  }

  async applyEncodingPreset(presetKey, adaptiveTier = null) {
    if (!this.videoSender) return;
    const base = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS.auto;
    let maxBitrate = base.maxBitrate;
    let maxFramerate = base.maxFramerate;
    let scaleDown = base.scaleResolutionDownBy || 1;

    if (presetKey === "auto" && adaptiveTier) {
      if (adaptiveTier === "low") {
        maxBitrate = 1_500_000;
        maxFramerate = 24;
        scaleDown = 1.5;
      } else if (adaptiveTier === "medium") {
        maxBitrate = 3_200_000;
        maxFramerate = 40;
        scaleDown = 1;
      } else {
        maxBitrate = 5_500_000;
        maxFramerate = 60;
        scaleDown = 1;
      }
    }

    const track = this.videoSender.track;
    if (track && "contentHint" in track) {
      track.contentHint = base.contentHint;
    }

    try {
      const params = this.videoSender.getParameters();
      if (!params.encodings || !params.encodings.length) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = maxBitrate;
      params.encodings[0].maxFramerate = maxFramerate;
      params.encodings[0].scaleResolutionDownBy = scaleDown;
      params.encodings[0].networkPriority = "high";
      params.encodings[0].priority = "high";
      params.degradationPreference = base.degradationPreference;
      await this.videoSender.setParameters(params);
    } catch (err) {
      console.warn("[WebRTC] No se pudieron aplicar parámetros de codificación:", err.message);
    }
  }

  async refreshSecurityCode() {
    try {
      const localSdp = this.pc?.localDescription?.sdp;
      const remoteSdp = this.pc?.remoteDescription?.sdp;
      if (localSdp && remoteSdp) {
        this.securityCode = await computeSessionSecurityCode(localSdp, remoteSdp);
      }
    } catch {}
    return this.securityCode;
  }

  async prepareViewer() {
    await this.initPeerConnection();
  }

  async handleOffer(sdp) {
    if (!this.pc) await this.initPeerConnection();
    await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    this.remoteDescSet = true;
    await this.flushPendingIce();

    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.refreshSecurityCode();

    this.sendSignal({
      type: "webrtc-answer",
      targetId: this.peerId,
      sdp: this.pc.localDescription,
    });
  }

  async handleAnswer(sdp) {
    if (!this.pc) return;
    await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    this.remoteDescSet = true;
    await this.refreshSecurityCode();
    await this.flushPendingIce();
  }

  async handleIceCandidate(candidate) {
    if (!candidate) return;
    if (!this.pc || !this.remoteDescSet) {
      this.pendingIce.push(candidate);
      return;
    }
    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore late/duplicate candidate
    }
  }

  async flushPendingIce() {
    const queue = this.pendingIce.splice(0, this.pendingIce.length);
    for (const c of queue) {
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore
      }
    }
  }

  sendMouseMove(x, y) {
    if (this.moveChannel && this.moveChannel.readyState === "open") {
      if (this.moveChannel.bufferedAmount > 4096) return;
      this.moveChannel.send(JSON.stringify({ t: "mm", x, y }));
    } else if (this.reliableChannel && this.reliableChannel.readyState === "open" && this.reliableChannel.bufferedAmount < 4096) {
      this.reliableChannel.send(JSON.stringify({ t: "mm", x, y }));
    }
  }

  sendReliable(payload) {
    if (this.reliableChannel && this.reliableChannel.readyState === "open") {
      this.reliableChannel.send(JSON.stringify(payload));
    }
  }

  startStatsAndPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.statsTimer) clearInterval(this.statsTimer);

    this.pingTimer = setInterval(() => {
      this.sendReliable({ t: "ping", ts: performance.now() });
    }, 1000);

    this.statsTimer = setInterval(async () => {
      if (!this.pc || this.closed) return;
      try {
        const stats = await this.pc.getStats();
        let fps = 0;
        let width = 0;
        let height = 0;
        let codec = "";
        let bitrateMbps = 0;
        let webrtcRttMs = null;
        let lossPct = 0;

        const codecsById = new Map();
        stats.forEach((report) => {
          if (report.type === "codec") {
            codecsById.set(report.id, report.mimeType || "");
          }
        });

        stats.forEach((report) => {
          if (report.type === "inbound-rtp" && report.kind === "video") {
            fps = Math.round(report.framesPerSecond || 0);
            width = report.frameWidth || 0;
            height = report.frameHeight || 0;
            if (report.codecId && codecsById.has(report.codecId)) {
              codec = codecsById.get(report.codecId).replace("video/", "");
            }
            const now = report.timestamp || performance.now();
            if (this.lastStatsTime > 0 && now > this.lastStatsTime) {
              const bytesDiff = (report.bytesReceived || 0) - this.lastBytesReceived;
              const secDiff = (now - this.lastStatsTime) / 1000;
              bitrateMbps = Math.max(0, (bytesDiff * 8) / secDiff / 1_000_000);

              const deltaLost = Math.max(0, (report.packetsLost || 0) - this.lastPacketsLost);
              const deltaRecv = Math.max(0, (report.packetsReceived || 0) - this.lastPacketsReceived);
              if (deltaLost + deltaRecv > 0) {
                lossPct = (deltaLost / (deltaLost + deltaRecv)) * 100;
              }
            }
            this.lastBytesReceived = report.bytesReceived || 0;
            this.lastPacketsLost = report.packetsLost || 0;
            this.lastPacketsReceived = report.packetsReceived || 0;
            this.lastStatsTime = now;
          }
          if (report.type === "candidate-pair" && report.state === "succeeded" && report.currentRoundTripTime != null) {
            webrtcRttMs = Math.round(report.currentRoundTripTime * 1000);
          }
        });

        const rttMs = this.measuredRttMs ?? webrtcRttMs;
        let suggestedTier = this.adaptiveTier;
        if (rttMs != null) {
          if (rttMs > 120 || lossPct > 3.5) {
            suggestedTier = "low";
            this.adaptiveStableTicks = 0;
          } else if (rttMs > 55 || lossPct > 1.2) {
            suggestedTier = "medium";
            this.adaptiveStableTicks = 0;
          } else {
            this.adaptiveStableTicks += 1;
            if (this.adaptiveStableTicks >= 4) suggestedTier = "high";
          }
        }
        const tierChanged = suggestedTier !== this.adaptiveTier;
        if (tierChanged) this.adaptiveTier = suggestedTier;

        this.onStats?.({
          rttMs,
          fps,
          width,
          height,
          codec: codec || "WebRTC",
          bitrateMbps: Number(bitrateMbps.toFixed(1)),
          lossPct: Number(lossPct.toFixed(1)),
          securityCode: this.securityCode,
          adaptiveTier: this.adaptiveTier,
          tierChanged,
        });
      } catch {
        // ignore stats error
      }
    }, 1000);
  }

  close() {
    this.closed = true;
    clearTimeout(this.iceRestartTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.statsTimer) clearInterval(this.statsTimer);
    if (this.moveChannel) {
      try { this.moveChannel.close(); } catch {}
    }
    if (this.reliableChannel) {
      try { this.reliableChannel.close(); } catch {}
    }
    if (this.fileChannel) {
      try { this.fileChannel.close(); } catch {}
    }
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    if (this.localAudioTrack) {
      try { this.localAudioTrack.stop(); } catch {}
      this.localAudioTrack = null;
    }
    if (this.localAudioStream) {
      for (const t of this.localAudioStream.getTracks()) t.stop();
      this.localAudioStream = null;
    }
    if (this.pc) {
      try { this.pc.close(); } catch {}
      this.pc = null;
    }
  }
}
