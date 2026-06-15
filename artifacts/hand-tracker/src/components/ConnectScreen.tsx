import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ConnectionStatus, DeviceRole } from "../hooks/useTrackpadSocket";

interface ConnectScreenProps {
  status: ConnectionStatus;
  code: string;
  role: DeviceRole | null;
  error: string;
  onGenerateCode: () => void;
  onJoinWithCode: (code: string) => void;
}

export function ConnectScreen({
  status,
  code,
  role,
  error,
  onGenerateCode,
  onJoinWithCode,
}: ConnectScreenProps) {
  const [inputCode, setInputCode] = useState("");
  const origin = window.location.origin;
  const busy = status === "generating" || status === "connecting";

  // ── PC waiting for phone ─────────────────────────────────────────────
  if (role === "pc" && (status === "waiting-phone" || status === "connecting")) {
    const phoneUrl = `${origin}?code=${code}`;
    return (
      <main className="connect">
        <div className="connect__card">
          <div className="connect__logo" aria-hidden="true">
            <span className="connect__logo-dot" />
            <span className="connect__logo-ring" />
          </div>

          <h1 className="connect__title">Waiting for phone…</h1>
          <p className="connect__subtitle">
            Scan the code or enter <strong>{code}</strong> on your phone.
          </p>

          <div className="connect__qr">
            <QRCodeSVG
              value={phoneUrl}
              size={160}
              bgColor="transparent"
              fgColor="#f5f5f5"
              level="M"
            />
          </div>

          <div className="connect__big-code">{code}</div>

          <p className="connect__hint" style={{ marginTop: 12, textAlign: "center" }}>
            Open <a className="connect__link" href={phoneUrl}>{origin}</a> on your phone
          </p>
        </div>
      </main>
    );
  }

  // ── Main connect screen ──────────────────────────────────────────────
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

        {/* PC side */}
        <div className="connect__section">
          <p className="connect__label">On your PC</p>
          <button
            className="connect__button"
            onClick={onGenerateCode}
            disabled={busy}
          >
            {status === "generating" ? "Generating…" : "Generate Code"}
          </button>
        </div>

        <div className="connect__divider">or</div>

        {/* Phone side */}
        <div className="connect__section">
          <p className="connect__label">On your phone — enter PC code</p>
          <div className="connect__key-row">
            <input
              className="connect__input connect__input--key"
              type="text"
              placeholder="e.g. BJFRBM"
              maxLength={8}
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") onJoinWithCode(inputCode);
              }}
            />
            <button
              className="connect__toggle"
              onClick={() => onJoinWithCode(inputCode)}
              disabled={busy}
            >
              Join
            </button>
          </div>
        </div>

        {error && <p className="connect__error">{error}</p>}

        {/* QR for quick phone access */}
        <section className="connect__steps">
          <h2 className="connect__steps-title">Open on your phone</h2>
          <p className="connect__web-url">
            Same Wi‑Fi: scan or open{" "}
            <a className="connect__link" href={origin}>{origin}</a>
          </p>
          <div className="connect__qr">
            <QRCodeSVG
              value={origin}
              size={140}
              bgColor="transparent"
              fgColor="#f5f5f5"
              level="M"
            />
          </div>
        </section>
      </div>
    </main>
  );
}
