import { randomBytes } from "node:crypto";
import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { logger } from "./lib/logger";

// Code: 6 human-readable chars shown on screen
// Token: 24 random hex chars — required to join, never displayed visibly
const CODE_CHARS  = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_TTL_MS = 10 * 60 * 1000;

interface Room {
  token: string;           // secret — both devices must present this
  pc: string | null;       // socket id of the PC (receiver)
  phone: string | null;    // socket id of the phone (controller)
  createdAt: number;
}

export const rooms = new Map<string, Room>();

function makeCode(): string {
  return Array.from({ length: 6 }, () =>
    CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  ).join("");
}

function makeToken(): string {
  return randomBytes(12).toString("hex"); // 24 hex chars = 96 bits
}

/** Called by the HTTP route. Returns both code and token (token shown once). */
export function generateRoom(): { code: string; token: string } {
  let code: string;
  do { code = makeCode(); } while (rooms.has(code));

  const token = makeToken();
  rooms.set(code, { token, pc: null, phone: null, createdAt: Date.now() });

  // Auto-expire empty rooms
  setTimeout(() => {
    const r = rooms.get(code);
    if (r && !r.pc && !r.phone) {
      rooms.delete(code);
      logger.info({ code }, "room expired (no one joined)");
    }
  }, CODE_TTL_MS);

  return { code, token };
}

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
    path: "/ws/socket.io",
  });

  io.on("connection", (socket) => {
    logger.info({ id: socket.id }, "socket connected");

    socket.on(
      "join-room",
      ({ code, token, role }: { code: string; token: string; role: "pc" | "phone" }) => {
        const c = typeof code  === "string" ? code.trim().toUpperCase() : "";
        const t = typeof token === "string" ? token.trim()              : "";

        // ── Basic presence checks ──────────────────────────────────
        if (!c || !t || !role) {
          socket.emit("error", "Missing code, token, or role.");
          socket.disconnect();
          return;
        }

        if (!rooms.has(c)) {
          socket.emit("error", "Code not found or expired.");
          socket.disconnect();
          return;
        }

        const room = rooms.get(c)!;

        // ── Token validation (the security gate) ──────────────────
        // Constant-time compare to prevent timing attacks
        const expected = Buffer.from(room.token);
        const provided  = Buffer.from(t);
        const tokenOk   =
          expected.length === provided.length &&
          require("node:crypto").timingSafeEqual(expected, provided);

        if (!tokenOk) {
          logger.warn({ code: c, role }, "join rejected — bad token");
          socket.emit("error", "Invalid session token. Use the QR code or link from the PC.");
          socket.disconnect();
          return;
        }

        // ── Role-slot checks ───────────────────────────────────────
        if (role === "pc" && room.pc && room.pc !== socket.id) {
          socket.emit("error", "A PC is already connected to this room.");
          socket.disconnect();
          return;
        }
        if (role === "phone" && room.phone && room.phone !== socket.id) {
          socket.emit("error", "A phone is already connected to this room.");
          socket.disconnect();
          return;
        }

        socket.join(c);
        (socket.data as Record<string, string>).code  = c;
        (socket.data as Record<string, string>).role  = role;
        room[role] = socket.id;

        socket.emit("joined", { role, code: c });
        socket.to(c).emit("peer-connected", { role });

        if (role === "phone" && room.pc)    socket.emit("peer-connected", { role: "pc" });
        if (role === "pc"    && room.phone) socket.emit("peer-connected", { role: "phone" });

        logger.info({ role, code: c }, "joined room");
      }
    );

    // Only authenticated (joined) sockets have socket.data.code set
    socket.on("move", ({ dx, dy }: { dx: number; dy: number }) => {
      const { code, role } = socket.data as Record<string, string>;
      if (!code || role !== "phone") return;
      socket.to(code).emit("move", { dx, dy });
    });

    socket.on("click", (type: string) => {
      const { code, role } = socket.data as Record<string, string>;
      if (!code || role !== "phone") return;
      socket.to(code).emit("click", type);
    });

    socket.on("scroll", ({ dx, dy }: { dx: number; dy: number }) => {
      const { code, role } = socket.data as Record<string, string>;
      if (!code || role !== "phone") return;
      socket.to(code).emit("scroll", { dx, dy });
    });

    socket.on("disconnect", () => {
      const { code, role } = socket.data as Record<string, string>;
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code)!;
      if (role === "pc"    && room.pc    === socket.id) room.pc    = null;
      if (role === "phone" && room.phone === socket.id) room.phone = null;
      socket.to(code).emit("peer-disconnected", { role });
      if (!room.pc && !room.phone) rooms.delete(code);
      logger.info({ role, code }, "socket disconnected");
    });
  });

  return io;
}
