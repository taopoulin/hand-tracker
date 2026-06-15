import { QRCodeSVG } from "qrcode.react";
import type { ConnectionStatus, CursorPos } from "../hooks/useTrackpadSocket";

interface PCReceiverProps {
  status: ConnectionStatus;
  code: string;
  token: string;
  cursor: CursorPos;
  lastClick: string;
  onDisconnect: () => void;
}

export function PCReceiver({ status, code, token, cursor, lastClick, onDisconnect }: PCReceiverProps) {
  const isConnected = status === "connected";
  const inviteUrl = `${window.location.origin}?code=${code}&token=${token}`;

  return (
    <div className="pc-receiver">
      {/* Live cursor dot — only when phone is connected */}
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

      {/* Top HUD */}
      <div className="pc-hud">
        <div className="pc-hud__left">
          <span className={`pc-hud__dot ${isConnected ? "pc-hud__dot--on" : "pc-hud__dot--wait"}`} />
          <span className="pc-hud__label">
            {isConnected ? "Phone connected — touch your phone to move the cursor" : "Waiting for phone…"}
          </span>
        </div>
        <button className="pc-hud__disconnect" onClick={onDisconnect}>Disconnect</button>
      </div>

      {/* Waiting: show QR */}
      {!isConnected && (
        <div className="pc-waiting">
          <p className="pc-waiting__label">Scan with your phone to connect</p>
          <div className="pc-waiting__qr">
            <QRCodeSVG
              value={inviteUrl}
              size={220}
              bgColor="transparent"
              fgColor="#f5f5f5"
              level="M"
            />
          </div>
          <div className="pc-waiting__code">{code}</div>
          <div className="pc-waiting__pulse" aria-hidden="true" />
        </div>
      )}

      {/* Connected: subtle bottom hint */}
      {isConnected && (
        <div className="pc-live-hint">Drag to move · Tap to click · Long-press for right click</div>
      )}
    </div>
  );
}
