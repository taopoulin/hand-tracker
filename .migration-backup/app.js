const PAIRING_KEY_PATTERN = /^ht_[A-Za-z0-9_-]{20,64}$/;
const DEFAULT_WS_URL = "http://localhost:3001";
const TAP_MOVE_THRESHOLD_PX = 12;
const TAP_TIME_THRESHOLD_MS = 280;
const SENSITIVITY_KEY = "hand-tracker-sensitivity";

const $ = (id) => document.getElementById(id);

const connectView = $("connect-view");
const sessionView = $("session-view");
const connectForm = $("connect-form");
const pairingKeyInput = $("pairing-key");
const toggleKeyBtn = $("toggle-key");
const connectError = $("connect-error");
const connectBtn = $("connect-btn");
const webUrlLink = $("web-url");
const statusDot = $("status-dot");
const statusLabel = $("status-label");
const maskedKeyEl = $("masked-key");
const sensitivityInput = $("sensitivity");
const scrollModeBtn = $("scroll-mode");
const disconnectBtn = $("disconnect");
const trackpad = $("trackpad");
const trackpadHint = $("trackpad-hint");

let socket = null;
let pairingKey = "";
let scrollMode = false;
let isReady = false;

const last = { x: 0, y: 0, t: 0 };
const touchStart = { x: 0, y: 0, t: 0 };
let mouseDown = false;

function resolveWsUrl() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("ws");
  if (fromQuery) return fromQuery;

  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return DEFAULT_WS_URL;
  }

  const protocol = window.location.protocol === "https:" ? "https" : "http";
  return `${protocol}://${host}:3001`;
}

function isValidPairingKey(key) {
  return PAIRING_KEY_PATTERN.test(key.trim());
}

function maskPairingKey(key) {
  const k = key.trim();
  if (k.length <= 14) return k;
  return `${k.slice(0, 7)}••••••••${k.slice(-4)}`;
}

function showError(msg) {
  connectError.textContent = msg;
  connectError.hidden = !msg;
}

function setStatus(status) {
  statusDot.className = "toolbar__dot";
  if (status === "connected") {
    statusDot.classList.add("toolbar__dot--live");
    statusLabel.textContent = "Connected";
  } else if (status === "waiting") {
    statusDot.classList.add("toolbar__dot--pending");
    statusLabel.textContent = "Waiting for PC…";
  } else if (status === "connecting") {
    statusDot.classList.add("toolbar__dot--pending");
    statusLabel.textContent = "Connecting…";
  } else {
    statusLabel.textContent = "Disconnected";
  }
}

function updateTrackpadState() {
  trackpad.classList.toggle("trackpad--disabled", !isReady);
  trackpad.classList.toggle("trackpad--scroll", scrollMode);

  if (!isReady) {
    trackpadHint.textContent = "Waiting for PC receiver…";
  } else if (scrollMode) {
    trackpadHint.textContent = "Drag to scroll";
  } else {
    trackpadHint.textContent =
      "Drag to move · Tap to click · Long-press for right click";
  }
}

function showConnectView() {
  connectView.hidden = false;
  sessionView.hidden = true;
}

function showSessionView() {
  connectView.hidden = true;
  sessionView.hidden = false;
}

function disconnect() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  isReady = false;
  pairingKey = "";
  showConnectView();
  connectBtn.disabled = false;
  connectBtn.textContent = "Connect";
}

function connect(key) {
  if (!isValidPairingKey(key)) {
    showError(
      "Invalid pairing key. Copy the full key from your PC (starts with ht_).",
    );
    return;
  }

  showError("");
  pairingKey = key.trim();
  maskedKeyEl.textContent = maskPairingKey(pairingKey);
  connectBtn.disabled = true;
  connectBtn.textContent = "Connecting…";
  showSessionView();
  setStatus("connecting");

  socket = io(resolveWsUrl(), {
    reconnection: true,
    reconnectionAttempts: 5,
  });

  socket.on("connect", () => {
    socket.emit("join", { room: pairingKey, role: "controller" });
  });

  socket.on("join-ok", () => {
    setStatus("waiting");
    updateTrackpadState();
  });

  socket.on("join-error", ({ message }) => {
    showError(message);
    disconnect();
  });

  socket.on("peer-joined", ({ role }) => {
    if (role === "receiver") {
      isReady = true;
      setStatus("connected");
      updateTrackpadState();
    }
  });

  socket.on("disconnect", () => {
    isReady = false;
    setStatus("disconnected");
    updateTrackpadState();
  });

  socket.on("connect_error", () => {
    showError("Could not reach the realtime server. Check your connection.");
    disconnect();
  });
}

function getSensitivity() {
  return Number(sensitivityInput.value) || 1.5;
}

function sendMove(dx, dy) {
  if (!socket || !isReady) return;
  const s = getSensitivity();
  socket.emit("move", { dx: dx * s, dy: dy * s });
}

function sendScroll(dx, dy) {
  if (!socket || !isReady) return;
  const s = getSensitivity();
  socket.emit("scroll", { dx: dx * s, dy: dy * s });
}

function sendClick(button) {
  if (!socket || !isReady) return;
  socket.emit("click", { button });
}

function applyDelta(dx, dy) {
  if (!isReady) return;
  if (scrollMode) sendScroll(dx, dy);
  else sendMove(dx, dy);
}

function maybeTap(endX, endY) {
  if (!isReady || scrollMode) return;
  const dx = Math.abs(endX - touchStart.x);
  const dy = Math.abs(endY - touchStart.y);
  const dt = Date.now() - touchStart.t;
  if (
    dx < TAP_MOVE_THRESHOLD_PX &&
    dy < TAP_MOVE_THRESHOLD_PX &&
    dt < TAP_TIME_THRESHOLD_MS
  ) {
    sendClick("left");
  }
}

// Touch handlers
trackpad.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const now = Date.now();
    last.x = t.clientX;
    last.y = t.clientY;
    last.t = now;
    touchStart.x = t.clientX;
    touchStart.y = t.clientY;
    touchStart.t = now;
  },
  { passive: false },
);

trackpad.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - last.x;
    const dy = t.clientY - last.y;
    last.x = t.clientX;
    last.y = t.clientY;
    applyDelta(dx, dy);
  },
  { passive: false },
);

trackpad.addEventListener(
  "touchend",
  (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    maybeTap(t.clientX, t.clientY);
  },
  { passive: false },
);

// Mouse handlers (desktop testing)
trackpad.addEventListener("mousedown", (e) => {
  mouseDown = true;
  const now = Date.now();
  last.x = e.clientX;
  last.y = e.clientY;
  last.t = now;
  touchStart.x = e.clientX;
  touchStart.y = e.clientY;
  touchStart.t = now;
});

trackpad.addEventListener("mousemove", (e) => {
  if (!mouseDown) return;
  const dx = e.clientX - last.x;
  const dy = e.clientY - last.y;
  last.x = e.clientX;
  last.y = e.clientY;
  applyDelta(dx, dy);
});

trackpad.addEventListener("mouseup", (e) => {
  if (!mouseDown) return;
  mouseDown = false;
  maybeTap(e.clientX, e.clientY);
});

trackpad.addEventListener("mouseleave", () => {
  mouseDown = false;
});

trackpad.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  sendClick("right");
});

// UI events
connectForm.addEventListener("submit", (e) => {
  e.preventDefault();
  connect(pairingKeyInput.value);
});

toggleKeyBtn.addEventListener("click", () => {
  const hidden = pairingKeyInput.type === "password";
  pairingKeyInput.type = hidden ? "text" : "password";
  toggleKeyBtn.textContent = hidden ? "Hide" : "Show";
});

pairingKeyInput.addEventListener("paste", (e) => {
  e.preventDefault();
  pairingKeyInput.value = e.clipboardData.getData("text").trim();
});

scrollModeBtn.addEventListener("click", () => {
  scrollMode = !scrollMode;
  scrollModeBtn.textContent = scrollMode ? "Scroll" : "Move";
  scrollModeBtn.classList.toggle("toolbar__mode--active", scrollMode);
  updateTrackpadState();
});

disconnectBtn.addEventListener("click", disconnect);

sensitivityInput.addEventListener("input", () => {
  localStorage.setItem(SENSITIVITY_KEY, sensitivityInput.value);
});

// Init
const savedSensitivity = localStorage.getItem(SENSITIVITY_KEY);
if (savedSensitivity) sensitivityInput.value = savedSensitivity;

const origin = window.location.origin;
webUrlLink.href = origin;
webUrlLink.textContent = origin;

updateTrackpadState();
