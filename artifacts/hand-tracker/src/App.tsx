import { useState, useEffect } from "react";
import { ConnectScreen } from "./components/ConnectScreen";
import { Toolbar } from "./components/Toolbar";
import { Trackpad } from "./components/Trackpad";
import { useTrackpadSocket } from "./hooks/useTrackpadSocket";

const SENSITIVITY_KEY = "hand-tracker-sensitivity";
const DEFAULT_SENSITIVITY = 1.5;

function App() {
  const {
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
    isReady,
  } = useTrackpadSocket();

  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY);
  const [scrollMode, setScrollMode] = useState(false);

  // Load saved sensitivity
  useEffect(() => {
    const saved = localStorage.getItem(SENSITIVITY_KEY);
    if (saved) setSensitivity(Number(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem(SENSITIVITY_KEY, String(sensitivity));
  }, [sensitivity]);

  // Auto-join if phone scanned a QR with ?code=XXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get("code");
    if (codeParam && status === "idle") {
      joinWithCode(codeParam);
    }
  }, []);

  const inSession =
    status === "connecting" ||
    status === "waiting-phone" ||
    status === "connected" ||
    status === "disconnected";

  // Only show trackpad once phone is connected as phone role
  if (inSession && role === "phone") {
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

  return (
    <ConnectScreen
      status={status}
      code={code}
      role={role}
      error={error}
      onGenerateCode={generateCode}
      onJoinWithCode={joinWithCode}
    />
  );
}

export default App;
