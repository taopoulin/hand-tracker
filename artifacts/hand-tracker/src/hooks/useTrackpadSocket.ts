import { useCallback, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "waiting-pc"
  | "connected"
  | "disconnected";

const PAIRING_KEY_PATTERN = /^ht_[A-Za-z0-9_-]{20,64}$/;

function isValidPairingKey(key: string): boolean {
  return PAIRING_KEY_PATTERN.test(key.trim());
}

function maskPairingKey(key: string): string {
  const k = key.trim();
  if (k.length <= 14) return k;
  return `${k.slice(0, 7)}••••••••${k.slice(-4)}`;
}

function resolveWsUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("ws");
  if (fromQuery) return fromQuery;
  // In Replit, the relay is served via /ws path on the same host
  return window.location.origin;
}

export function useTrackpadSocket() {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [room, setRoom] = useState("");
  const [error, setError] = useState("");
  const socketRef = useRef<Socket | null>(null);

  const connect = useCallback((key: string) => {
    if (!isValidPairingKey(key)) {
      setError("Invalid pairing key. Copy the full key from your PC (starts with ht_).");
      return;
    }

    setError("");
    const trimmedKey = key.trim();
    setRoom(maskPairingKey(trimmedKey));
    setStatus("connecting");

    const wsUrl = resolveWsUrl();
    const socket = io(wsUrl, {
      path: "/ws/socket.io",
      reconnection: true,
      reconnectionAttempts: 5,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join", { room: trimmedKey, role: "controller" });
    });

    socket.on("join-ok", () => {
      setStatus("waiting-pc");
    });

    socket.on("join-error", ({ message }: { message: string }) => {
      setError(message);
      socket.disconnect();
      socketRef.current = null;
      setStatus("idle");
      setRoom("");
    });

    socket.on("peer-joined", ({ role }: { role: string }) => {
      if (role === "receiver") {
        setStatus("connected");
      }
    });

    socket.on("disconnect", () => {
      setStatus("disconnected");
    });

    socket.on("connect_error", () => {
      setError("Could not reach the relay server. Check your connection.");
      socket.disconnect();
      socketRef.current = null;
      setStatus("idle");
      setRoom("");
    });
  }, []);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setStatus("idle");
    setRoom("");
    setError("");
  }, []);

  const sendMove = useCallback((dx: number, dy: number) => {
    socketRef.current?.emit("move", { dx, dy });
  }, []);

  const sendClick = useCallback((button: string) => {
    socketRef.current?.emit("click", { button });
  }, []);

  const sendScroll = useCallback((dx: number, dy: number) => {
    socketRef.current?.emit("scroll", { dx, dy });
  }, []);

  const isReady = status === "connected";

  return {
    status,
    room,
    error,
    connect,
    disconnect,
    sendMove,
    sendClick,
    sendScroll,
    isReady,
  };
}
