# Hand Tracker — PC Receiver

Runs on your PC and moves the real OS mouse based on phone touch events.

## Install

```bash
pip install pyautogui "python-socketio[client]" requests
```

## Run

```bash
# Auto-generate a code (displays it — enter this on your phone)
python receiver.py

# Or join an existing code
python receiver.py ABC123

# Point at a custom relay
python receiver.py --relay https://your-relay.replit.app
```

## Safety

Move the mouse to **any corner of the screen** to immediately stop control (pyautogui failsafe).

## Vercel frontend setup

1. Deploy `artifacts/hand-tracker/` to Vercel
2. Add environment variable in Vercel dashboard:
   ```
   VITE_RELAY_URL = https://your-relay.replit.app
   ```
3. The app will fetch room codes and connect sockets from that relay URL automatically.
