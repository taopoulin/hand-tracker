import { useCallback, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

export type ConnectionStatus =
  | "idle"
  | "generating"
  | "waiting-phone"
  | "connecting"
  | "connected"
  | "disconnected";

export type DeviceRole = "pc" | "phone";

function resolveRelayUrl(): string {
  // In dev (Replit), relay is served on the same origin via /ws path
  return window.location.origin;
}

export function useTrackpadSocket() {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [code, setCode] = useState("");
  const [role, setRole] = useState<DeviceRole | null>(null);
  const [error, setError] = useState("");
  const socketRef = useRef<Socket | null>(null);

  function cleanup() {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  }

  // PC: fetch a fresh code and connect as "pc"
  const generateCode = useCallback(async () => {
    setStatus("generating");
    setError("");
    try {
      const res = await fetch("/api/room-code");
      if (!res.ok) throw new Error("Server error");
      const { code: newCode } = await res.json() as { code: string };
      setCode(newCode);
      setRole("pc");
      connectSocket(newCode, "pc");
    } catch {
      setError("Could not reach the server. Is the relay running?");
      setStatus("idle");
    }
  }, []);

  // Phone: join an existing room by code
  const joinWithCode = useCallback((inputCode: string) => {
    const c = inputCode.trim().toUpperCase();
    if (!c || c.length < 4) {
      setError("Enter the code shown on the PC.");
      return;
    }
    setError("");
    setCode(c);
    setRole("phone");
    connectSocket(c, "phone");
  }, []);

  function connectSocket(roomCode: string, deviceRole: DeviceRole) {
    cleanup();
    setStatus("connecting");

    const socket = io(resolveRelayUrl(), {
      path: "/ws/socket.io",
      reconnection: false,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-room", { code: roomCode, role: deviceRole });
    });

    socket.on("joined", () => {
      if (deviceRole === "pc") setStatus("waiting-phone");
      else setStatus("waiting-phone"); // phone waits for PC to ack
    });

    socket.on("peer-connected", () => {
      setStatus("connected");
    });

    socket.on("error", (msg: string) => {
      setError(msg);
      cleanup();
      setStatus("idle");
      setCode("");
      setRole(null);
    });

    socket.on("peer-disconnected", () => {
      setStatus("disconnected");
    });

    socket.on("disconnect", () => {
      if (status !== "idle") setStatus("disconnected");
    });

    socket.on("connect_error", () => {
      setError("Could not reach the relay server. Check your connection.");
      cleanup();
      setStatus("idle");
      setCode("");
      setRole(null);
    });
  }

  const disconnect = useCallback(() => {
    cleanup();
    setStatus("idle");
    setCode("");
    setRole(null);
    setError("");
  }, []);

  const sendMove = useCallback((dx: number, dy: number) => {
    socketRef.current?.emit("move", { dx, dy });
  }, []);

  const sendClick = useCallback((button: string) => {
    socketRef.current?.emit("click", button);
  }, []);

  const sendScroll = useCallback((dx: number, dy: number) => {
    socketRef.current?.emit("scroll", { dx, dy });
  }, []);

  return {
    status,
    code,
    role,
    error,
    generateCode,
    joinWithCode,
    disconnect,
    sendMove,
    sendClick,
    sendScroll,
    isReady: status === "connected",
  };
}
