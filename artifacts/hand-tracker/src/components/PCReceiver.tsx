import type { ConnectionStatus, CursorPos } from "../hooks/useTrackpadSocket";

interface PCReceiverProps {
  status: ConnectionStatus;
  code: string;
  cursor: CursorPos;
  lastClick: string;
  onDisconnect: () => void;
}

export function PCReceiver({ status, code, cursor, lastClick, onDisconnect }: PCReceiverProps) {
  const isConnected = status === "connected";

  return (
    <div className="pc-receiver">
      {/* Cursor dot */}
      {isConnected && (
        <div
          className={[
            "pc-cursor",
            lastClick === "left"  ? "pc-cursor--click-left"  : "",
            lastClick === "right" ? "pc-cursor--click-right" : "",
          ].filter(Boolean).join(" ")}
          style={{ left: `${cursor.x}%`, top: `${cursor.y}%` }}
          aria-hidden="true"
        />
      )}

      {/* HUD overlay */}
      <div className="pc-hud">
        <div className="pc-hud__left">
          <span className={`pc-hud__dot ${isConnected ? "pc-hud__dot--on" : "pc-hud__dot--wait"}`} />
          <span className="pc-hud__label">
            {isConnected ? "Phone connected" : `Waiting for phone — code: ${code}`}
          </span>
        </div>
        <button className="pc-hud__disconnect" onClick={onDisconnect}>
          Disconnect
        </button>
      </div>

      {/* Centre placeholder while waiting */}
      {!isConnected && (
        <div className="pc-waiting">
          <div className="pc-waiting__code">{code}</div>
          <p className="pc-waiting__hint">
            Open this app on your phone, tap <strong>Join</strong>, and enter the code above
          </p>
          <div className="pc-waiting__pulse" aria-hidden="true" />
        </div>
      )}

      {/* Connected hint */}
      {isConnected && (
        <div className="pc-live-hint">Touch your phone to move the cursor</div>
      )}
    </div>
  );
}
