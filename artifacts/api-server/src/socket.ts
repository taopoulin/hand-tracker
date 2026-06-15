import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { logger } from "./lib/logger";

const PAIRING_KEY_PATTERN = /^ht_[A-Za-z0-9_-]{20,64}$/;

function isValidPairingKey(key: string): boolean {
  return typeof key === "string" && PAIRING_KEY_PATTERN.test(key.trim());
}

function maskKey(key: string): string {
  const k = key.trim();
  if (k.length <= 10) return "ht_••••";
  return `${k.slice(0, 5)}••••${k.slice(-3)}`;
}

interface RoomState {
  controller: string | null;
  receiver: string | null;
}

const rooms = new Map<string, RoomState>();

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
    path: "/ws/socket.io",
  });

  io.on("connection", (socket) => {
    logger.info({ id: socket.id }, "socket connected");

    socket.on("join", ({ room, role }: { room: string; role: string }) => {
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
      const r = rooms.get(key)!;

      if (role === "receiver" && r.receiver && r.receiver !== socket.id) {
        socket.emit("join-error", {
          message: "A PC receiver is already using this pairing key.",
        });
        return;
      }

      socket.join(key);
      (socket.data as Record<string, string>).room = key;
      (socket.data as Record<string, string>).role = role;
      r[role as "controller" | "receiver"] = socket.id;

      socket.emit("join-ok", { role });
      socket.to(key).emit("peer-joined", { role });

      if (role === "controller" && r.receiver) {
        socket.emit("peer-joined", { role: "receiver" });
      }

      logger.info({ role, room: maskKey(key) }, "peer joined room");
    });

    socket.on("move", ({ dx, dy }: { dx: number; dy: number }) => {
      const data = socket.data as Record<string, string>;
      if (data.role !== "controller") return;
      socket.to(data.room).emit("move", { dx, dy });
    });

    socket.on("click", ({ button }: { button: string }) => {
      const data = socket.data as Record<string, string>;
      if (data.role !== "controller") return;
      socket.to(data.room).emit("click", { button });
    });

    socket.on("scroll", ({ dx, dy }: { dx: number; dy: number }) => {
      const data = socket.data as Record<string, string>;
      if (data.role !== "controller") return;
      socket.to(data.room).emit("scroll", { dx, dy });
    });

    socket.on("disconnect", () => {
      const data = socket.data as Record<string, string>;
      const { room, role } = data;
      if (room && rooms.has(room)) {
        const r = rooms.get(room)!;
        if (r[role as "controller" | "receiver"] === socket.id) {
          r[role as "controller" | "receiver"] = null;
        }
        if (!r.controller && !r.receiver) rooms.delete(room);
      }
    });
  });

  return io;
}
