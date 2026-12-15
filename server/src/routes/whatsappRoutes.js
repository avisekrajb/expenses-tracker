import { Router } from "express";
import auth from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { sendWhatsAppText, sendWhatsAppDocument, whatsappStatus, waDailyLimit } from "../services/whatsapp.js";
import User from "../models/User.js";

const router = Router();
router.use(auth);

const cleanPhone = (v) => String(v || "").replace(/[^\d]/g, "");

router.get("/status", asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select("waDay waCount whatsapp");
  const today = new Date();
  const ymd = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const used = user?.waDay === ymd ? Number(user.waCount || 0) : 0;
  const lim = waDailyLimit();
  res.json({ ...whatsappStatus(), ...lim, usedToday: used, remainingToday: Math.max(0, lim.limit - used), savedNumber: user?.whatsapp || "" });
}));

router.post("/send", asyncHandler(async (req, res) => {
  const to = cleanPhone(req.body?.to);
  const text = String(req.body?.text || "").slice(0, 4000);
  const kind = String(req.body?.kind || "receipt").slice(0, 40);
  if (!to) throw new HttpError(400, "WhatsApp number is required.");
  if (!text) throw new HttpError(400, "Message is required.");
  const out = await sendWhatsAppText({ to, text, userId: req.userId, kind });
  await User.findByIdAndUpdate(req.userId, { $set: { whatsapp: to } }).catch(() => {});
  res.json(out);
}));

router.post("/send-document", asyncHandler(async (req, res) => {
  const to = cleanPhone(req.body?.to);
  const fileName = String(req.body?.fileName || "kharcha-receipts.html").slice(0, 120);
  const mimeType = String(req.body?.mimeType || "text/html").slice(0, 100);
  const caption = String(req.body?.caption || "").slice(0, 1000);
  const data = String(req.body?.dataBase64 || "");
  if (!to) throw new HttpError(400, "WhatsApp number is required.");
  if (!data) throw new HttpError(400, "File data is required.");
  const buf = Buffer.from(data, "base64");
  if (!buf.length) throw new HttpError(400, "File is empty.");
  if (buf.length > 6 * 1024 * 1024) throw new HttpError(400, "File is too large.");
  const out = await sendWhatsAppDocument({ to, fileBuffer: buf, fileName, mimeType, caption, userId: req.userId, kind: "document" });
  await User.findByIdAndUpdate(req.userId, { $set: { whatsapp: to } }).catch(() => {});
  res.json(out);
}));

export default router;
