import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ConnectionStatus } from "../hooks/useTrackpadSocket";

interface ConnectScreenProps {
  onConnect: (key: string) => void;
  status: ConnectionStatus;
  error: string;
}

export function ConnectScreen({ onConnect, status, error }: ConnectScreenProps) {
  const [keyValue, setKeyValue] = useState("");
  const [showKey, setShowKey] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isConnecting = status === "connecting";
  const origin = window.location.origin;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onConnect(keyValue);
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const text = e.clipboardData.getData("text").trim();
    setKeyValue(text);
  }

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

        <form onSubmit={handleSubmit} className="connect__form">
          <label className="connect__label" htmlFor="pairing-key">
            Pairing key
          </label>

          <div className="connect__key-row">
            <input
              ref={inputRef}
              id="pairing-key"
              className="connect__input connect__input--key"
              type={showKey ? "text" : "password"}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ht_xxxxxxxxxxxxxxxx"
              maxLength={67}
              value={keyValue}
              onChange={(e) => setKeyValue(e.target.value)}
              onPaste={handlePaste}
            />
            <button
              type="button"
              className="connect__toggle"
              onClick={() => setShowKey((v) => !v)}
            >
              {showKey ? "Hide" : "Show"}
            </button>
          </div>

          <p className="connect__hint">
            Copy the key printed when you run the PC receiver.
          </p>

          {error && <p className="connect__error">{error}</p>}

          <button
            className="connect__button"
            type="submit"
            disabled={isConnecting}
          >
            {isConnecting ? "Connecting…" : "Connect"}
          </button>
        </form>

        <section className="connect__steps">
          <h2 className="connect__steps-title">Open on your phone</h2>
          <p className="connect__web-url">
            Same Wi‑Fi: scan the code or open{" "}
            <a className="connect__link" href={origin}>
              {origin}
            </a>
          </p>

          <div className="connect__qr">
            <QRCodeSVG
              value={origin}
              size={148}
              bgColor="transparent"
              fgColor="#f5f5f5"
              level="M"
            />
          </div>

          <h2 className="connect__steps-title connect__steps-title--spaced">
            Setup on your PC
          </h2>
          <ol className="connect__steps-list">
            <li>
              Relay:{" "}
              <code className="connect__code">npm run dev:server</code>
            </li>
            <li>
              Receiver:
              <code className="connect__code">cd receiver</code>
              <code className="connect__code">python receiver.py</code>
            </li>
            <li>Paste that key above — do not share it</li>
          </ol>
        </section>
      </div>
    </main>
  );
}
