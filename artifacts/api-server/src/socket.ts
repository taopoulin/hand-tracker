import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { logger } from "./lib/logger";

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no O/0/I/1 to avoid confusion
const CODE_TTL_MS = 10 * 60 * 1000; // codes expire after 10 min if nobody joins

interface Room {
  pc: string | null;       // socket id of the PC (receiver)
  phone: string | null;    // socket id of the phone (controller)
  createdAt: number;
}

// Exported so the HTTP route can call generateCode() and read activeCodes
export const rooms = new Map<string, Room>();

export function generateCode(): string {
  let code: string;
  do {
    code = Array.from({ length: 6 }, () =>
      CHARS[Math.floor(Math.random() * CHARS.length)]
    ).join("");
  } while (rooms.has(code));

  rooms.set(code, { pc: null, phone: null, createdAt: Date.now() });

  // Auto-expire if nobody joins within TTL
  setTimeout(() => {
    const r = rooms.get(code);
    if (r && !r.pc && !r.phone) {
      rooms.delete(code);
      logger.info({ code }, "room expired (no one joined)");
    }
  }, CODE_TTL_MS);

  return code;
}

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
    path: "/ws/socket.io",
  });

  io.on("connection", (socket) => {
    logger.info({ id: socket.id }, "socket connected");

    // role: "pc" (receiver, sitting at the computer)
    //       "phone" (controller, the trackpad)
    socket.on("join-room", ({ code, role }: { code: string; role: "pc" | "phone" }) => {
      const c = typeof code === "string" ? code.trim().toUpperCase() : "";

      if (!c || !role) {
        socket.emit("error", "Missing code or role.");
        return;
      }

      if (!rooms.has(c)) {
        socket.emit("error", "Code not found. Ask the PC to generate a new one.");
        return;
      }

      const room = rooms.get(c)!;

      if (role === "pc" && room.pc && room.pc !== socket.id) {
        socket.emit("error", "A PC is already connected to this room.");
        return;
      }
      if (role === "phone" && room.phone && room.phone !== socket.id) {
        socket.emit("error", "A phone is already connected to this room.");
        return;
      }

      socket.join(c);
      (socket.data as Record<string, string>).code = c;
      (socket.data as Record<string, string>).role = role;
      room[role] = socket.id;

      socket.emit("joined", { role, code: c });

      // Tell the peer the other side is here
      socket.to(c).emit("peer-connected", { role });

      // If phone joins and PC is already here, tell phone too
      if (role === "phone" && room.pc) {
        socket.emit("peer-connected", { role: "pc" });
      }
      if (role === "pc" && room.phone) {
        socket.emit("peer-connected", { role: "phone" });
      }

      logger.info({ role, code: c }, "joined room");
    });

    // Phone → PC: cursor movement
    socket.on("move", ({ dx, dy }: { dx: number; dy: number }) => {
      const { code, role } = socket.data as Record<string, string>;
      if (role !== "phone") return;
      socket.to(code).emit("move", { dx, dy });
    });

    // Phone → PC: mouse click
    socket.on("click", (type: string) => {
      const { code, role } = socket.data as Record<string, string>;
      if (role !== "phone") return;
      socket.to(code).emit("click", type);
    });

    // Phone → PC: scroll
    socket.on("scroll", ({ dx, dy }: { dx: number; dy: number }) => {
      const { code, role } = socket.data as Record<string, string>;
      if (role !== "phone") return;
      socket.to(code).emit("scroll", { dx, dy });
    });

    socket.on("disconnect", () => {
      const { code, role } = socket.data as Record<string, string>;
      if (!code || !rooms.has(code)) return;

      const room = rooms.get(code)!;
      if (role === "pc" && room.pc === socket.id) room.pc = null;
      if (role === "phone" && room.phone === socket.id) room.phone = null;

      socket.to(code).emit("peer-disconnected", { role });

      // Clean up empty rooms
      if (!room.pc && !room.phone) rooms.delete(code);

      logger.info({ role, code }, "socket disconnected");
    });
  });

  return io;
}
