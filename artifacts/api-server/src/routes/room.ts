import { Router } from "express";
import { generateCode, rooms } from "../socket";

const router = Router();

// PC calls this to get a fresh pairing code
router.get("/room-code", (_req, res) => {
  const code = generateCode();
  res.json({ code });
});

// Optional: check if a code is still valid before the phone tries to join
router.get("/room/:code", (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  if (!rooms.has(code)) {
    res.status(404).json({ error: "Code not found or expired." });
    return;
  }
  const room = rooms.get(code)!;
  res.json({
    code,
    pcConnected: !!room.pc,
    phoneConnected: !!room.phone,
  });
});

export default router;
