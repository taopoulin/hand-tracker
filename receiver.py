"""
Hand Tracker — PC Receiver
Connects to the relay server and controls the real OS mouse.

Usage:
  python receiver.py                  # auto-generates a code + token
  python receiver.py --relay https://your-relay.replit.app

Requirements:
  pip install pyautogui "python-socketio[client]" requests
"""

import argparse
import sys

try:
    import pyautogui
except ImportError:
    print("Missing dependency: pip install pyautogui")
    sys.exit(1)

try:
    import socketio
except ImportError:
    print("Missing dependency: pip install 'python-socketio[client]'")
    sys.exit(1)

try:
    import requests
except ImportError:
    print("Missing dependency: pip install requests")
    sys.exit(1)


# ── Config ─────────────────────────────────────────────────────────────────────

DEFAULT_RELAY = "https://60477724-e38b-40ba-8775-5d7c2639f13d-00-3owxdr5qp8mgy.picard.replit.dev"

parser = argparse.ArgumentParser(description="Hand Tracker PC Receiver")
parser.add_argument("--relay",       default=DEFAULT_RELAY, help="Relay server URL")
parser.add_argument("--sensitivity", type=float, default=1.5,
                    help="Mouse sensitivity multiplier (default: 1.5). Higher = faster.")
args = parser.parse_args()

RELAY       = args.relay.rstrip("/")
SENSITIVITY = max(0.1, min(args.sensitivity, 10.0))  # clamp to sane range

# Remove the default 0.1s pause pyautogui adds after every call — critical for
# smooth dragging and low-latency movement.
pyautogui.PAUSE = 0
pyautogui.FAILSAFE = True  # keep corner-escape as emergency stop

# Drag state — set by mousedown/mouseup events
drag_active = False


# ── Fetch code + token from relay ──────────────────────────────────────────────

def get_room() -> tuple[str, str]:
    """Returns (code, token) for a fresh room."""
    try:
        r = requests.get(f"{RELAY}/api/room-code", timeout=10)
        r.raise_for_status()
        data = r.json()
        return data["code"], data["token"]
    except Exception as e:
        print(f"Could not reach relay server at {RELAY}")
        print(f"Error: {e}")
        sys.exit(1)


CODE, TOKEN = get_room()


def print_banner(code: str, relay: str) -> None:
    w = 60
    print("=" * w)
    print("  Hand Tracker — PC Receiver")
    print()
    print(f"  Room code   : {code}")
    print(f"  Sensitivity : {SENSITIVITY}x  (change with --sensitivity 2.0)")
    print()
    print("  Open this URL on your phone:")
    print(f"  {relay}?code={code}&token={TOKEN}")
    print()
    print("  Move mouse to any CORNER of the screen to stop (failsafe).")
    print("=" * w)


print_banner(CODE, RELAY)


# ── pyautogui ─────────────────────────────────────────────────────────────────

pyautogui.FAILSAFE = True
pyautogui.PAUSE    = 0


# ── Socket.IO ─────────────────────────────────────────────────────────────────

sio = socketio.Client(reconnection=False, logger=False, engineio_logger=False)


@sio.event
def connect():
    # Send code + token + role — all three are required by the server
    sio.emit("join-room", {"code": CODE, "token": TOKEN, "role": "pc"})


@sio.on("joined")
def on_joined(_data):
    print(f"\nWaiting for phone to connect…")


@sio.on("peer-connected")
def on_peer_connected(_data):
    print("Phone connected! Your mouse is now being controlled.\n")


@sio.on("peer-disconnected")
def on_peer_disconnected(_data):
    print("\nPhone disconnected. Waiting for reconnect…")


@sio.on("move")
def on_move(data):
    try:
        dx = data["dx"] * SENSITIVITY
        dy = data["dy"] * SENSITIVITY
        pyautogui.moveRel(dx, dy, duration=0)
    except pyautogui.FailSafeException:
        print("Failsafe triggered — move mouse away from top-left corner to resume.")
        global drag_active
        drag_active = False
        pyautogui.mouseUp(button="left")
        sio.disconnect()


@sio.on("click")
def on_click(button: str):
    try:
        if button == "double":
            pyautogui.doubleClick()
        elif button in ("left", "right", "middle"):
            pyautogui.click(button=button)
        else:
            pyautogui.click(button="left")
    except pyautogui.FailSafeException:
        sio.disconnect()


@sio.on("scroll")
def on_scroll(data):
    try:
        clicks = -int(data.get("dy", 0) / 30)
        if clicks:
            pyautogui.scroll(clicks)
    except pyautogui.FailSafeException:
        sio.disconnect()


@sio.on("mousedown")
def on_mousedown():
    global drag_active
    try:
        drag_active = True
        pyautogui.mouseDown(button="left")
        print("[drag] mouse button DOWN")
    except pyautogui.FailSafeException:
        drag_active = False
        sio.disconnect()


@sio.on("mouseup")
def on_mouseup():
    global drag_active
    try:
        drag_active = False
        pyautogui.mouseUp(button="left")
        print("[drag] mouse button UP")
    except pyautogui.FailSafeException:
        drag_active = False
        sio.disconnect()


@sio.on("zoom")
def on_zoom(data):
    try:
        delta = int(data.get("delta", 0) / 15)
        if delta:
            pyautogui.keyDown("ctrl")
            pyautogui.scroll(delta)
            pyautogui.keyUp("ctrl")
    except pyautogui.FailSafeException:
        sio.disconnect()


@sio.on("error")
def on_error(msg: str):
    print(f"\nServer rejected connection: {msg}")
    sio.disconnect()


@sio.event
def disconnect():
    print("Disconnected from relay.")


# ── Run ────────────────────────────────────────────────────────────────────────

try:
    sio.connect(RELAY, socketio_path="/ws/socket.io", transports=["websocket"])
    sio.wait()
except KeyboardInterrupt:
    print("\nStopped.")
    sio.disconnect()
except Exception as e:
    print(f"Connection failed: {e}")
    sys.exit(1)
