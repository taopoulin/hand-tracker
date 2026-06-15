"use client";

import { useEffect, useState } from "react";
import { ConnectScreen } from "@/components/ConnectScreen";
import { Toolbar } from "@/components/Toolbar";
import { Trackpad } from "@/components/Trackpad";
import { useTrackpadSocket } from "@/hooks/useTrackpadSocket";
import { DEFAULT_SENSITIVITY } from "@/lib/config";

const SENSITIVITY_KEY = "hand-tracker-sensitivity";

export default function HomePage() {
  const {
    status,
    room,
    error,
    connect,
    disconnect,
    sendMove,
    sendClick,
    sendScroll,
    isReady,
  } = useTrackpadSocket();

  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY);
  const [scrollMode, setScrollMode] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(SENSITIVITY_KEY);
    if (saved) setSensitivity(Number(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem(SENSITIVITY_KEY, String(sensitivity));
  }, [sensitivity]);

  const inSession =
    status === "connecting" ||
    status === "waiting-pc" ||
    status === "connected" ||
    status === "disconnected";

  if (!inSession) {
    return <ConnectScreen onConnect={connect} status={status} error={error} />;
  }

  return (
    <main className="session">
      <Toolbar
        status={status}
        room={room}
        onDisconnect={disconnect}
        sensitivity={sensitivity}
        onSensitivityChange={setSensitivity}
        scrollMode={scrollMode}
        onScrollModeChange={setScrollMode}
      />
      <Trackpad
        sensitivity={sensitivity}
        scrollMode={scrollMode}
        disabled={!isReady}
        onMove={sendMove}
        onClick={sendClick}
        onScroll={sendScroll}
      />
    </main>
  );
}
