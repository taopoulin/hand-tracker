import { useState, useEffect } from "react";
import { ConnectScreen } from "./components/ConnectScreen";
import { Toolbar } from "./components/Toolbar";
import { Trackpad } from "./components/Trackpad";
import { PCReceiver } from "./components/PCReceiver";
import { useTrackpadSocket } from "./hooks/useTrackpadSocket";

const SENSITIVITY_KEY = "hand-tracker-sensitivity";
const DEFAULT_SENSITIVITY = 1.5;

function App() {
  const {
    status, code, token, role, error, cursor, lastClick,
    generateCode, joinWithCode, disconnect,
    sendMove, sendClick, sendScroll,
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

  // Auto-join when phone opens the invite link (?code=XXX&token=YYY)
  useEffect(() => {
    if (status !== "idle") return;
    const params = new URLSearchParams(window.location.search);
    const c = params.get("code");
    const t = params.get("token");
    if (c && t) joinWithCode(c, t);
  }, []);

  // ── PC receiver view ───────────────────────────────────────────────────────
  if (role === "pc" && status !== "idle") {
    return (
      <PCReceiver
        status={status}
        code={code}
        token={token}
        cursor={cursor}
        lastClick={lastClick}
        onDisconnect={disconnect}
      />
    );
  }

  // ── Phone trackpad view ────────────────────────────────────────────────────
  if (role === "phone" && status !== "idle") {
    return (
      <main className="session">
        <Toolbar
          status={status}
          room={code}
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

  // ── Connect / home screen ──────────────────────────────────────────────────
  return (
    <ConnectScreen
      status={status}
      code={code}
      token={token}
      role={role}
      error={error}
      onGenerateCode={generateCode}
      onJoinWithCode={joinWithCode}
    />
  );
}

export default App;
