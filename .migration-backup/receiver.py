"""PC receiver — run: python receiver.py [PAIRING_KEY]"""
import os
import re
import secrets
import sys

import pyautogui
import socketio

WS_URL = os.environ.get("WS_URL", "http://localhost:3001")
PAIRING_KEY_PATTERN = re.compile(r"^ht_[A-Za-z0-9_-]{20,64}$")


def generate_pairing_key() -> str:
    return "ht_" + secrets.token_urlsafe(24)


def is_valid_key(key: str) -> bool:
    return bool(PAIRING_KEY_PATTERN.match(key.strip()))


def print_pairing_banner(key: str) -> None:
    border = "=" * 52
    print(border)
    print("  Hand Tracker — paste this pairing key on your phone")
    print()
    print(f"  {key}")
    print()
    print(border)


def resolve_pairing_key() -> str:
    if len(sys.argv) > 1:
        key = sys.argv[1].strip()
        if not is_valid_key(key):
            print("Invalid pairing key format.")
            print("Expected format: ht_xxxxxxxx (20+ url-safe characters)")
            print("Run without arguments to generate a new key.")
            sys.exit(1)
        return key

    key = generate_pairing_key()
    print_pairing_banner(key)
    return key


ROOM = resolve_pairing_key()

pyautogui.FAILSAFE = True

sio = socketio.Client()


@sio.event
def connect():
    print("Connected to relay")
    sio.emit("join", {"room": ROOM, "role": "receiver"})
    print("Waiting for phone to connect with this pairing key…")


@sio.on("join-error")
def on_join_error(data):
    print(f"Join failed: {data.get('message', 'Unknown error')}")
    sio.disconnect()


@sio.on("move")
def on_move(data):
    pyautogui.moveRel(data["dx"], data["dy"])


@sio.on("click")
def on_click(data):
    pyautogui.click(button=data.get("button", "left"))


@sio.on("scroll")
def on_scroll(data):
    pyautogui.scroll(-data.get("dy", 0))


sio.connect(WS_URL)
sio.wait()
