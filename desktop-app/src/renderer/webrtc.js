// Ultra-low-latency WebRTC Peer Engine for Costamed Remote

export const QUALITY_PRESETS = {
  "low-latency": {
    label: "Ultra Baja Latencia (60 FPS)",
    maxBitrate: 4_500_000,
    maxFramerate: 60,
    contentHint: "motion",
    degradationPreference: "maintain-framerate",
  },
  balanced: {
    label: "Equilibrado (60 FPS HD)",
    maxBitrate: 7_500_000,
    maxFramerate: 60,
    contentHint: "motion",
    degradationPreference: "balanced",
  },
  sharp: {
    label: "Alta Nitidez (Texto/Detalle)",
    maxBitrate: 12_000_000,
    maxFramerate: 30,
    contentHint: "detail",
    degradationPreference: "maintain-resolution",
  },
};

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

function preferHardwareCodecs(transceiver) {
  if (!transceiver || typeof transceiver.setCodecPreferences !== "function") return;
  const caps = RTCRtpSender.getCapabilities?.("video");
  if (!caps || !caps.codecs) return;

  // Prefer H.264 (hardware NVENC/QSV/AMF on Windows 10+), then VP8, then VP9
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
  constructor({ role, peerId, iceServers, sendSignal, onRemoteStream, onControlMessage, onStateChange, onStats }) {
    this.role = role; // 'host' | 'viewer'
    this.peerId = peerId;
    this.iceServers = Array.isArray(iceServers) && iceServers.length ? iceServers : DEFAULT_ICE_SERVERS;
    this.sendSignal = sendSignal;
    this.onRemoteStream = onRemoteStream;
    this.onControlMessage = onControlMessage;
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
    this.pendingIce = [];
    this.remoteDescSet = false;
    this.statsTimer = null;
    this.pingTimer = null;
    this.lastBytesReceived = 0;
    this.lastStatsTime = 0;
    this.measuredRttMs = null;
    this.closed = false;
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
      this.onStateChange?.(state);
    };

    this.pc.oniceconnectionstatechange = () => {
      const state = this.pc?.iceConnectionState;
      if (state === "failed" || state === "disconnected") {
        this.onStateChange?.(state);
      }
    };

    if (this.role === "viewer") {
      this.remoteStream = new MediaStream();
      // Viewer receives video + optional audio tracks and data channels initiated by Host
      this.pc.ontrack = (e) => {
        // Minimize WebRTC receiver playout/jitter buffer delay
        try {
          if (e.receiver) {
            if ("playoutDelayHint" in e.receiver) e.receiver.playoutDelayHint = 0;
            if ("jitterBufferTarget" in e.receiver) e.receiver.jitterBufferTarget = 0;
          }
        } catch {
          // ignore
        }

        // Accumulate both video and audio tracks cleanly into a single MediaStream
        if (!this.remoteStream.getTrackById(e.track.id)) {
          this.remoteStream.addTrack(e.track);
        }
        this.onRemoteStream?.(this.remoteStream);
      };

      this.pc.ondatachannel = (e) => {
        const ch = e.channel;
        if (ch.label === "input-move") this.moveChannel = ch;
        else this.reliableChannel = ch;
        this.setupDataChannel(ch);
      };
    } else {
      // Host creates both low-latency DataChannels before creating the Offer
      this.moveChannel = this.pc.createDataChannel("input-move", {
        ordered: false,
        maxRetransmits: 0,
      });

      this.reliableChannel = this.pc.createDataChannel("input-reliable", {
        ordered: true,
      });

      this.setupDataChannel(this.moveChannel);
      this.setupDataChannel(this.reliableChannel);
    }
  }

  setupDataChannel(ch) {
    ch.onopen = () => {
      if (ch.label === "input-reliable") {
        if (this.role === "viewer") {
          this.startStatsAndPing();
        } else {
          // Host notifies viewer of available displays as soon as channel opens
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

      this.onControlMessage?.(msg);
    };
  }

  async startAsHost(presetKey = "low-latency", audioConfig = { transmitMode: "system", transmitDeviceId: "" }) {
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

  async captureAndAttachScreen(presetKey = "low-latency", audioConfig = null, attachAudio = false) {
    const preset = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS["low-latency"];
    const wantSystemAudio = Boolean(attachAudio && audioConfig && audioConfig.transmitMode === "system");

    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: preset.maxFramerate, max: 60 },
          cursor: "always",
        },
        audio: wantSystemAudio,
      });
    } catch (err) {
      // Fallback gracefully to video-only if Windows loopback audio fails on a device without audio output
      if (wantSystemAudio) {
        console.warn("[WebRTC] Audio loopback no disponible, continuando solo con video:", err.message);
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            frameRate: { ideal: preset.maxFramerate, max: 60 },
            cursor: "always",
          },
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

    // Attach optional audio track (system loopback or selected input device)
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

  async applyEncodingPreset(presetKey) {
    if (!this.videoSender) return;
    const preset = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS["low-latency"];

    const track = this.videoSender.track;
    if (track && "contentHint" in track) {
      track.contentHint = preset.contentHint;
    }

    try {
      const params = this.videoSender.getParameters();
      if (!params.encodings || !params.encodings.length) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = preset.maxBitrate;
      params.encodings[0].maxFramerate = preset.maxFramerate;
      params.encodings[0].networkPriority = "high";
      params.encodings[0].priority = "high";
      params.degradationPreference = preset.degradationPreference;
      await this.videoSender.setParameters(params);
    } catch (err) {
      console.warn("[WebRTC] No se pudieron aplicar parámetros de codificación:", err.message);
    }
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
      // Drop if buffer has queued data to keep movement strictly real-time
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
            }
            this.lastBytesReceived = report.bytesReceived || 0;
            this.lastStatsTime = now;
          }
          if (report.type === "candidate-pair" && report.state === "succeeded" && report.currentRoundTripTime != null) {
            webrtcRttMs = Math.round(report.currentRoundTripTime * 1000);
          }
        });

        this.onStats?.({
          rttMs: this.measuredRttMs ?? webrtcRttMs,
          fps,
          width,
          height,
          codec: codec || "WebRTC",
          bitrateMbps: Number(bitrateMbps.toFixed(1)),
        });
      } catch {
        // ignore stats error
      }
    }, 1000);
  }

  close() {
    this.closed = true;
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.statsTimer) clearInterval(this.statsTimer);
    if (this.moveChannel) {
      try { this.moveChannel.close(); } catch {}
    }
    if (this.reliableChannel) {
      try { this.reliableChannel.close(); } catch {}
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
