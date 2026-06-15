import { Router } from "express";
import { generateRoom, rooms } from "../socket";

const router = Router();

/**
 * PC calls this once to get a fresh code + secret token.
 * The token is returned only here — never again. Store it in the URL / QR.
 */
router.get("/room-code", (_req, res) => {
  const { code, token } = generateRoom();
  res.json({ code, token });
});

/**
 * Lightweight status check — does NOT expose the token.
 */
router.get("/room/:code", (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  if (!rooms.has(code)) {
    res.status(404).json({ error: "Code not found or expired." });
    return;
  }
  const room = rooms.get(code)!;
  res.json({ code, pcConnected: !!room.pc, phoneConnected: !!room.phone });
});

export default router;
