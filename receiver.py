"""
Hand Tracker — PC Receiver
Connects to the relay server and controls the real OS mouse.

Usage:
  python receiver.py                  # auto-generates a code
  python receiver.py ABC123           # join with an existing code
  python receiver.py --relay https://your-relay.replit.app

Requirements:
  pip install python-socketio[client] pyautogui requests
"""

import argparse
import sys
import threading
import time

try:
    import pyautogui
except ImportError:
    print("Missing: pip install pyautogui")
    sys.exit(1)

try:
    import socketio
except ImportError:
    print("Missing: pip install python-socketio[client]")
    sys.exit(1)

try:
    import requests
except ImportError:
    print("Missing: pip install requests")
    sys.exit(1)


# ── Config ────────────────────────────────────────────────────────────────────

DEFAULT_RELAY = "https://60477724-e38b-40ba-8775-5d7c2639f13d-00-3owxdr5qp8mgy.picard.replit.dev"

parser = argparse.ArgumentParser(description="Hand Tracker PC Receiver")
parser.add_argument("code",    nargs="?",      help="6-letter room code (skips auto-generate)")
parser.add_argument("--relay", default=DEFAULT_RELAY, help="Relay server URL")
args = parser.parse_args()

RELAY = args.relay.rstrip("/")


# ── Get or generate a room code ───────────────────────────────────────────────

def generate_code() -> str:
    try:
        r = requests.get(f"{RELAY}/api/room-code", timeout=10)
        r.raise_for_status()
        return r.json()["code"]
    except Exception as e:
        print(f"Could not reach relay server at {RELAY}")
        print(f"Error: {e}")
        sys.exit(1)


CODE = args.code.strip().upper() if args.code else generate_code()


def print_banner(code: str) -> None:
    w = 54
    print("=" * w)
    print("  Hand Tracker — PC Receiver")
    print()
    print(f"  Room code:  {code}")
    print()
    print("  Open the app on your phone and enter this code.")
    print("  Move the mouse to any corner to STOP (failsafe).")
    print("=" * w)


print_banner(CODE)

# ── pyautogui setup ───────────────────────────────────────────────────────────

pyautogui.FAILSAFE = True   # move mouse to corner to abort
pyautogui.PAUSE    = 0      # no delay between calls (we throttle via network)


# ── Socket.IO client ──────────────────────────────────────────────────────────

sio = socketio.Client(reconnection=False, logger=False, engineio_logger=False)
connected = threading.Event()


@sio.event
def connect():
    sio.emit("join-room", {"code": CODE, "role": "pc"})


@sio.on("joined")
def on_joined(_data):
    print(f"\nJoined room {CODE}. Waiting for phone to connect…")


@sio.on("peer-connected")
def on_peer_connected(_data):
    print("Phone connected! Controlling your mouse now.\n")
    connected.set()


@sio.on("peer-disconnected")
def on_peer_disconnected(_data):
    print("\nPhone disconnected.")
    connected.clear()


@sio.on("move")
def on_move(data):
    try:
        pyautogui.moveRel(data["dx"], data["dy"], duration=0)
    except pyautogui.FailSafeException:
        print("Failsafe triggered — mouse moved to corner. Exiting.")
        sio.disconnect()


@sio.on("click")
def on_click(button: str):
    try:
        b = button if button in ("left", "right", "middle") else "left"
        pyautogui.click(button=b)
    except pyautogui.FailSafeException:
        sio.disconnect()


@sio.on("scroll")
def on_scroll(data):
    try:
        # pyautogui scroll: positive = up, negative = down
        clicks = -int(data.get("dy", 0) / 30)
        if clicks:
            pyautogui.scroll(clicks)
    except pyautogui.FailSafeException:
        sio.disconnect()


@sio.on("error")
def on_error(msg: str):
    print(f"Server error: {msg}")
    sio.disconnect()


@sio.event
def disconnect():
    print("Disconnected from relay.")


# ── Connect ───────────────────────────────────────────────────────────────────

try:
    sio.connect(RELAY, socketio_path="/ws/socket.io", transports=["websocket"])
    sio.wait()
except KeyboardInterrupt:
    print("\nStopped by user.")
    sio.disconnect()
except Exception as e:
    print(f"Connection failed: {e}")
    sys.exit(1)
