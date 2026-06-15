import { useRef, useCallback } from "react";

const TAP_MOVE_THRESHOLD_PX = 12;
const TAP_TIME_THRESHOLD_MS = 280;

interface TrackpadProps {
  sensitivity: number;
  scrollMode: boolean;
  disabled: boolean;
  onMove: (dx: number, dy: number) => void;
  onClick: (button: string) => void;
  onScroll: (dx: number, dy: number) => void;
}

interface Point {
  x: number;
  y: number;
  t: number;
}

function hintText(disabled: boolean, scrollMode: boolean): string {
  if (disabled) return "Waiting for PC receiver…";
  if (scrollMode) return "Drag to scroll";
  return "Drag to move · Tap to click · Long-press for right click";
}

export function Trackpad({
  sensitivity,
  scrollMode,
  disabled,
  onMove,
  onClick,
  onScroll,
}: TrackpadProps) {
  const last = useRef<Point>({ x: 0, y: 0, t: 0 });
  const touchStart = useRef<Point>({ x: 0, y: 0, t: 0 });
  const mouseDown = useRef(false);

  const applyDelta = useCallback(
    (dx: number, dy: number) => {
      if (disabled) return;
      const sdx = dx * sensitivity;
      const sdy = dy * sensitivity;
      if (scrollMode) {
        onScroll(sdx, sdy);
      } else {
        onMove(sdx, sdy);
      }
    },
    [disabled, scrollMode, sensitivity, onMove, onScroll],
  );

  const maybeTap = useCallback(
    (endX: number, endY: number) => {
      if (disabled || scrollMode) return;
      const dx = Math.abs(endX - touchStart.current.x);
      const dy = Math.abs(endY - touchStart.current.y);
      const dt = Date.now() - touchStart.current.t;
      if (
        dx < TAP_MOVE_THRESHOLD_PX &&
        dy < TAP_MOVE_THRESHOLD_PX &&
        dt < TAP_TIME_THRESHOLD_MS
      ) {
        onClick("left");
      }
    },
    [disabled, scrollMode, onClick],
  );

  const trackpadClass = [
    "trackpad",
    disabled ? "trackpad--disabled" : "",
    scrollMode ? "trackpad--scroll" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={trackpadClass}
      role="application"
      aria-label="Trackpad"
      onTouchStart={(e) => {
        e.preventDefault();
        const t = e.touches[0];
        const now = Date.now();
        last.current = { x: t.clientX, y: t.clientY, t: now };
        touchStart.current = { x: t.clientX, y: t.clientY, t: now };
      }}
      onTouchMove={(e) => {
        e.preventDefault();
        const t = e.touches[0];
        const dx = t.clientX - last.current.x;
        const dy = t.clientY - last.current.y;
        last.current = { x: t.clientX, y: t.clientY, t: Date.now() };
        applyDelta(dx, dy);
      }}
      onTouchEnd={(e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        maybeTap(t.clientX, t.clientY);
      }}
      onMouseDown={(e) => {
        mouseDown.current = true;
        const now = Date.now();
        last.current = { x: e.clientX, y: e.clientY, t: now };
        touchStart.current = { x: e.clientX, y: e.clientY, t: now };
      }}
      onMouseMove={(e) => {
        if (!mouseDown.current) return;
        const dx = e.clientX - last.current.x;
        const dy = e.clientY - last.current.y;
        last.current = { x: e.clientX, y: e.clientY, t: Date.now() };
        applyDelta(dx, dy);
      }}
      onMouseUp={(e) => {
        if (!mouseDown.current) return;
        mouseDown.current = false;
        maybeTap(e.clientX, e.clientY);
      }}
      onMouseLeave={() => {
        mouseDown.current = false;
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onClick("right");
      }}
    >
      <div className="trackpad__surface" aria-hidden="true" />
      <p className="trackpad__hint">{hintText(disabled, scrollMode)}</p>
    </div>
  );
}
