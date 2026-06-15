import { QRCodeSVG } from "qrcode.react";
import type { ConnectionStatus, DeviceRole } from "../hooks/useTrackpadSocket";

interface ConnectScreenProps {
  status: ConnectionStatus;
  code: string;
  token: string;
  role: DeviceRole | null;
  error: string;
  onGenerateCode: () => void;
  onJoinWithCode: (code: string, token: string) => void;
}

export function ConnectScreen({
  status, code, token, role, error, onGenerateCode,
}: ConnectScreenProps) {
  const origin = window.location.origin;
  const busy = status === "generating" || status === "connecting";

  // ── Home screen ────────────────────────────────────────────────────────────
  return (
    <main className="connect">
      <div className="connect__card">
        <div className="connect__logo" aria-hidden="true">
          <span className="connect__logo-dot" />
          <span className="connect__logo-ring" />
        </div>

        <h1 className="connect__title">Hand Tracker</h1>
        <p className="connect__subtitle">
          Turn your phone into a wireless trackpad for your PC.
        </p>

        <div className="connect__section">
          <p className="connect__label">Step 1 — click on your PC</p>
          <button className="connect__button" onClick={onGenerateCode} disabled={busy}>
            {busy ? "Connecting…" : "Generate Code"}
          </button>
        </div>

        <div className="connect__section">
          <p className="connect__label">Step 2 — scan the QR on your phone</p>
          <p className="connect__hint" style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.38)", marginTop: 4, lineHeight: 1.5 }}>
            After clicking above, a QR code appears. Scan it with your phone and you're connected.
          </p>
        </div>

        {error && <p className="connect__error">{error}</p>}

        <section className="connect__steps">
          <h2 className="connect__steps-title">Open on your phone first?</h2>
          <p className="connect__web-url">
            Scan to open the app on your phone, then wait for the PC to generate a code.
          </p>
          <div className="connect__qr">
            <QRCodeSVG value={origin} size={130} bgColor="transparent" fgColor="#f5f5f5" level="M" />
          </div>
        </section>
      </div>
    </main>
  );
}
