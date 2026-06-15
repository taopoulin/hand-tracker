import type { ConnectionStatus } from "../hooks/useTrackpadSocket";

interface ToolbarProps {
  status: ConnectionStatus;
  room: string;
  onDisconnect: () => void;
  sensitivity: number;
  onSensitivityChange: (v: number) => void;
  scrollMode: boolean;
  onScrollModeChange: (v: boolean) => void;
}

function statusLabel(status: ConnectionStatus): string {
  switch (status) {
    case "connecting":
      return "Connecting…";
    case "waiting-pc":
      return "Waiting for PC…";
    case "connected":
      return "Connected";
    case "disconnected":
      return "Disconnected";
    default:
      return "Disconnected";
  }
}

function dotClass(status: ConnectionStatus): string {
  if (status === "connected") return "toolbar__dot toolbar__dot--live";
  if (status === "connecting" || status === "waiting-pc")
    return "toolbar__dot toolbar__dot--pending";
  return "toolbar__dot";
}

export function Toolbar({
  status,
  room,
  onDisconnect,
  sensitivity,
  onSensitivityChange,
  scrollMode,
  onScrollModeChange,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar__left">
        <span className={dotClass(status)} />
        <div className="toolbar__meta">
          <span className="toolbar__status">{statusLabel(status)}</span>
          {room && <span className="toolbar__room">{room}</span>}
        </div>
      </div>

      <div className="toolbar__controls">
        <label className="toolbar__control">
          <span>Sensitivity</span>
          <input
            type="range"
            min="0.5"
            max="4"
            step="0.1"
            value={sensitivity}
            onChange={(e) => onSensitivityChange(Number(e.target.value))}
          />
        </label>
        <button
          type="button"
          className={`toolbar__mode${scrollMode ? " toolbar__mode--active" : ""}`}
          onClick={() => onScrollModeChange(!scrollMode)}
        >
          {scrollMode ? "Scroll" : "Move"}
        </button>
        <button
          type="button"
          className="toolbar__disconnect"
          onClick={onDisconnect}
        >
          Disconnect
        </button>
      </div>
    </header>
  );
}
