# Hand Tracker

A wireless trackpad app that turns your phone into a trackpad for your PC over Wi-Fi using Socket.IO.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API/relay server (port 8080)
- `pnpm --filter @workspace/hand-tracker run dev` — run the frontend (port 21671)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Socket.IO
- Frontend: React + Vite, vanilla CSS (dark theme)
- Build: esbuild (CJS bundle for server)

## Where things live

- `artifacts/hand-tracker/src/` — React frontend (ConnectScreen, Toolbar, Trackpad components)
- `artifacts/hand-tracker/src/hooks/useTrackpadSocket.ts` — Socket.IO client hook
- `artifacts/api-server/src/socket.ts` — Socket.IO relay server logic
- `artifacts/api-server/src/app.ts` — Express app
- `.migration-backup/receiver.py` — Python receiver script for PC (not ported to server)

## Architecture decisions

- Socket.IO relay is integrated into the Express api-server (not a separate process), listening on `/ws/socket.io` path
- The proxy routes `/ws` to the api-server so WebSocket connections work through the shared proxy
- Frontend CSS uses vanilla CSS classes (not Tailwind) to match the original dark-theme design exactly
- The relay server holds pairing rooms in-memory (Map) — no database needed
- Frontend connects to the same origin via `/ws/socket.io` path

## Product

Users open the app on their phone, enter a pairing key from their PC receiver, and the phone becomes a wireless trackpad. Supports move, scroll, left click, and right click. Features a sensitivity slider and scroll mode toggle.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- The `socket.io-client` must be in `dependencies` (not `devDependencies`) for the Vite build
- `/ws` must be listed in the api-server's `artifact.toml` paths array for Socket.IO to work through the proxy
- The app uses `touch-action: none` on the body to prevent scroll interference on mobile

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
