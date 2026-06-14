import { Server } from "socket.io";

const PORT = process.env.PORT || 3001;
const PAIRING_KEY_PATTERN = /^ht_[A-Za-z0-9_-]{20,64}$/;

function isValidPairingKey(key) {
  return typeof key === "string" && PAIRING_KEY_PATTERN.test(key.trim());
}

function maskKey(key) {
  const k = key.trim();
  if (k.length <= 10) return "ht_••••";
  return `${k.slice(0, 5)}••••${k.slice(-3)}`;
}

const io = new Server(PORT, {
  cors: { origin: "*" },
});

const rooms = new Map();

io.on("connection", (socket) => {
  console.log("connected:", socket.id);

  socket.on("join", ({ room, role }) => {
    const key = typeof room === "string" ? room.trim() : "";

    if (!key || !role) {
      socket.emit("join-error", { message: "Missing pairing key or role." });
      return;
    }

    if (!isValidPairingKey(key)) {
      socket.emit("join-error", {
        message: "Invalid pairing key. Use the key shown on your PC receiver.",
      });
      return;
    }

    if (role !== "controller" && role !== "receiver") {
      socket.emit("join-error", { message: "Invalid role." });
      return;
    }

    if (!rooms.has(key)) rooms.set(key, { controller: null, receiver: null });
    const r = rooms.get(key);

    if (role === "receiver" && r.receiver && r.receiver !== socket.id) {
      socket.emit("join-error", {
        message: "A PC receiver is already using this pairing key.",
      });
      return;
    }

    socket.join(key);
    socket.data.room = key;
    socket.data.role = role;
    r[role] = socket.id;

    socket.emit("join-ok", { role });
    socket.to(key).emit("peer-joined", { role });

    if (role === "controller" && r.receiver) {
      socket.emit("peer-joined", { role: "receiver" });
    }

    console.log(`${role} joined room ${maskKey(key)}`);
  });

  socket.on("move", ({ dx, dy }) => {
    if (socket.data.role !== "controller") return;
    socket.to(socket.data.room).emit("move", { dx, dy });
  });

  socket.on("click", ({ button }) => {
    if (socket.data.role !== "controller") return;
    socket.to(socket.data.room).emit("click", { button });
  });

  socket.on("scroll", ({ dx, dy }) => {
    if (socket.data.role !== "controller") return;
    socket.to(socket.data.room).emit("scroll", { dx, dy });
  });

  socket.on("disconnect", () => {
    const { room, role } = socket.data;
    if (room && rooms.has(room)) {
      const r = rooms.get(room);
      if (r[role] === socket.id) r[role] = null;
      if (!r.controller && !r.receiver) rooms.delete(room);
    }
  });
});

console.log(`Relay server on port ${PORT}`);
