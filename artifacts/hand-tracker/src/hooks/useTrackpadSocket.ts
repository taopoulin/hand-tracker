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
export interface CursorPos { x: number; y: number }

export interface TrackpadHook {
  status: ConnectionStatus;
  code: string;
  token: string;
  role: DeviceRole | null;
  error: string;
  cursor: CursorPos;
  lastClick: string;
  generateCode: () => void;
  joinWithCode: (code: string, token: string) => void;
  disconnect: () => void;
  sendMove: (dx: number, dy: number) => void;
  sendClick: (button: string) => void;
  sendScroll: (dx: number, dy: number) => void;
  isReady: boolean;
}

export function useTrackpadSocket(): TrackpadHook {
  const [status, setStatus]       = useState<ConnectionStatus>("idle");
  const [code, setCode]           = useState("");
  const [token, setToken]         = useState("");
  const [role, setRole]           = useState<DeviceRole | null>(null);
  const [error, setError]         = useState("");
  const [cursor, setCursor]       = useState<CursorPos>({ x: 50, y: 50 });
  const [lastClick, setLastClick] = useState("");
  const socketRef  = useRef<Socket | null>(null);
  const cursorRef  = useRef<CursorPos>({ x: 50, y: 50 });

  function cleanup() {
    socketRef.current?.disconnect();
    socketRef.current = null;
  }

  function connectSocket(roomCode: string, roomToken: string, deviceRole: DeviceRole) {
    cleanup();
    setStatus("connecting");

    const relayUrl = import.meta.env.VITE_RELAY_URL ?? window.location.origin;
    const socket = io(relayUrl, { path: "/ws/socket.io", reconnection: false });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-room", { code: roomCode, token: roomToken, role: deviceRole });
    });

    socket.on("joined", () => {
      setStatus(deviceRole === "pc" ? "waiting-phone" : "connecting");
    });

    socket.on("peer-connected", () => setStatus("connected"));
    socket.on("peer-disconnected", () => setStatus("disconnected"));

    // PC: receive cursor/click events from phone
    socket.on("move", ({ dx, dy }: { dx: number; dy: number }) => {
      const W = window.innerWidth  || 1280;
      const H = window.innerHeight || 800;
      const next = {
        x: Math.max(0, Math.min(100, cursorRef.current.x + (dx / W) * 100)),
        y: Math.max(0, Math.min(100, cursorRef.current.y + (dy / H) * 100)),
      };
      cursorRef.current = next;
      setCursor({ ...next });
    });

    socket.on("click", (type: string) => {
      setLastClick(type);
      setTimeout(() => setLastClick(""), 300);
    });

    socket.on("error", (msg: string) => {
      setError(msg);
      cleanup();
      setStatus("idle");
      setCode("");
      setToken("");
      setRole(null);
    });

    socket.on("connect_error", () => {
      setError("Could not reach the relay server.");
      cleanup();
      setStatus("idle");
      setCode("");
      setToken("");
      setRole(null);
    });

    socket.on("disconnect", () => {
      setStatus((s) => (s === "idle" ? "idle" : "disconnected"));
    });
  }

  const generateCode = useCallback(async () => {
    setStatus("generating");
    setError("");
    try {
      const relayBase = import.meta.env.VITE_RELAY_URL ?? window.location.origin;
      const res = await fetch(`${relayBase}/api/room-code`);
      if (!res.ok) throw new Error();
      const { code: c, token: t } = (await res.json()) as { code: string; token: string };
      setCode(c);
      setToken(t);
      setRole("pc");
      connectSocket(c, t, "pc");
    } catch {
      setError("Could not reach the server.");
      setStatus("idle");
    }
  }, []);

  // Phone calls this after reading ?code=XXX&token=YYY from the URL
  const joinWithCode = useCallback((inputCode: string, inputToken: string) => {
    const c = inputCode.trim().toUpperCase();
    const t = inputToken.trim();
    if (!c || c.length < 4) { setError("Enter the code shown on the PC."); return; }
    if (!t)                  { setError("Missing session token. Use the link or QR from the PC."); return; }
    setError("");
    setCode(c);
    setToken(t);
    setRole("phone");
    connectSocket(c, t, "phone");
  }, []);

  const disconnect = useCallback(() => {
    cleanup();
    setStatus("idle");
    setCode("");
    setToken("");
    setRole(null);
    setError("");
    cursorRef.current = { x: 50, y: 50 };
    setCursor({ x: 50, y: 50 });
  }, []);

  const sendMove   = useCallback((dx: number, dy: number) => { socketRef.current?.emit("move",   { dx, dy }); }, []);
  const sendClick  = useCallback((b: string)              => { socketRef.current?.emit("click",  b);          }, []);
  const sendScroll = useCallback((dx: number, dy: number) => { socketRef.current?.emit("scroll", { dx, dy }); }, []);

  return {
    status, code, token, role, error, cursor, lastClick,
    generateCode, joinWithCode, disconnect,
    sendMove, sendClick, sendScroll,
    isReady: status === "connected",
  };
}
