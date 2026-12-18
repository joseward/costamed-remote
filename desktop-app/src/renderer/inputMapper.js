// Maps DOM Mouse & Keyboard events to Windows Virtual Keys / Unicode / Normalized Video Coordinates

const CODE_TO_VK = {
  Backspace: [0x08, 0],
  Tab: [0x09, 0],
  Enter: [0x0d, 0],
  NumpadEnter: [0x0d, 1],
  ShiftLeft: [0xa0, 0],
  ShiftRight: [0xa1, 1],
  ControlLeft: [0xa2, 0],
  ControlRight: [0xa3, 1],
  AltLeft: [0xa4, 0],
  AltRight: [0xa5, 1],
  Pause: [0x13, 0],
  CapsLock: [0x14, 0],
  Escape: [0x1b, 0],
  Space: [0x20, 0],
  PageUp: [0x21, 1],
  PageDown: [0x22, 1],
  End: [0x23, 1],
  Home: [0x24, 1],
  ArrowLeft: [0x25, 1],
  ArrowUp: [0x26, 1],
  ArrowRight: [0x27, 1],
  ArrowDown: [0x28, 1],
  PrintScreen: [0x2c, 1],
  Insert: [0x2d, 1],
  Delete: [0x2e, 1],
  MetaLeft: [0x5b, 1],
  MetaRight: [0x5c, 1],
  ContextMenu: [0x5d, 1],
  NumLock: [0x90, 1],
  ScrollLock: [0x91, 0],
  F1: [0x70, 0],
  F2: [0x71, 0],
  F3: [0x72, 0],
  F4: [0x73, 0],
  F5: [0x74, 0],
  F6: [0x75, 0],
  F7: [0x76, 0],
  F8: [0x77, 0],
  F9: [0x78, 0],
  F10: [0x79, 0],
  F11: [0x7a, 0],
  F12: [0x7b, 0],
  Numpad0: [0x60, 0],
  Numpad1: [0x61, 0],
  Numpad2: [0x62, 0],
  Numpad3: [0x63, 0],
  Numpad4: [0x64, 0],
  Numpad5: [0x65, 0],
  Numpad6: [0x66, 0],
  Numpad7: [0x67, 0],
  Numpad8: [0x68, 0],
  Numpad9: [0x69, 0],
  NumpadMultiply: [0x6a, 0],
  NumpadAdd: [0x6b, 0],
  NumpadSubtract: [0x6d, 0],
  NumpadDecimal: [0x6e, 0],
  NumpadDivide: [0x6f, 1],
  Semicolon: [0xba, 0],
  Equal: [0xbb, 0],
  Comma: [0xbc, 0],
  Minus: [0xbd, 0],
  Period: [0xbe, 0],
  Slash: [0xbf, 0],
  Backquote: [0xc0, 0],
  BracketLeft: [0xdb, 0],
  Backslash: [0xdc, 0],
  BracketRight: [0xdd, 0],
  Quote: [0xde, 0],
};

// Letters A-Z and Digits 0-9
for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  CODE_TO_VK[`Key${ch}`] = [65 + i, 0];
}
for (let i = 0; i <= 9; i++) {
  CODE_TO_VK[`Digit${i}`] = [48 + i, 0];
}

const MODIFIER_VKS = new Set([0xa0, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5, 0x5b, 0x5c]);

export function mapKeyEventToInput(e, isKeyDown) {
  // If it's a normal printable character (no Ctrl/Alt/Meta), inject Unicode directly on keydown
  // so Spanish characters (ñ, á, ¿, @, etc.) always match regardless of remote keyboard layout.
  if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key && e.key.length === 1 && e.code !== "Space") {
    if (!isKeyDown) return null;
    const codeUnit = e.key.charCodeAt(0);
    if (codeUnit >= 32 && codeUnit <= 0xffff) {
      return { t: "ch", c: codeUnit };
    }
  }

  const mapped = CODE_TO_VK[e.code];
  if (mapped) {
    const [vk, ext] = mapped;
    return { t: isKeyDown ? "kd" : "ku", vk, ext };
  }

  // Fallback for keys by keyCode when code is unmapped
  if (e.keyCode && e.keyCode > 0 && e.keyCode < 255) {
    return { t: isKeyDown ? "kd" : "ku", vk: e.keyCode, ext: 0 };
  }

  return null;
}

export function isModifierVk(vk) {
  return MODIFIER_VKS.has(vk);
}

/**
 * Computes exact normalized [0..1] coordinates relative to the actual rendered
 * video image inside an `object-fit: contain` <video> element.
 */
export function getNormalizedVideoCoords(videoEl, clientX, clientY) {
  const rect = videoEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  // In 1:1 native scale mode, the <video> element matches the video aspect ratio directly
  if (videoEl.classList.contains("scale-native")) {
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    return {
      x: Math.max(0, Math.min(1, relX)),
      y: Math.max(0, Math.min(1, relY)),
      inside: relX >= 0 && relX <= 1 && relY >= 0 && relY <= 1,
    };
  }

  const vw = videoEl.videoWidth || rect.width;
  const vh = videoEl.videoHeight || rect.height;

  const elemRatio = rect.width / rect.height;
  const videoRatio = vw / vh;

  let renderW = rect.width;
  let renderH = rect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (videoRatio > elemRatio) {
    renderW = rect.width;
    renderH = rect.width / videoRatio;
    offsetY = (rect.height - renderH) / 2;
  } else {
    renderH = rect.height;
    renderW = rect.height * videoRatio;
    offsetX = (rect.width - renderW) / 2;
  }

  const relX = (clientX - rect.left - offsetX) / renderW;
  const relY = (clientY - rect.top - offsetY) / renderH;

  if (relX < 0 || relX > 1 || relY < 0 || relY > 1) {
    return {
      x: Math.max(0, Math.min(1, relX)),
      y: Math.max(0, Math.min(1, relY)),
      inside: false,
    };
  }

  return { x: relX, y: relY, inside: true };
}
