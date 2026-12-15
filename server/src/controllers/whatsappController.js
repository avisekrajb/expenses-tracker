import { asyncHandler, HttpError } from "../middleware/error.js";
import { connectWhatsApp, disconnectWhatsApp, whatsappStatus, whatsappQr, sendWhatsAppText, waDailyLimit } from "../services/whatsapp.js";
import { getSettings } from "../services/siteSettings.js";

export const status = asyncHandler(async (_req, res) => {
  res.json({ ...whatsappStatus(), ...waDailyLimit() });
});

export const qr = asyncHandler(async (_req, res) => {
  res.json({ qr: whatsappQr(), ...whatsappStatus() });
});

export const connect = asyncHandler(async (req, res) => {
  const forceNew = Boolean(req.body?.forceNew);
  await connectWhatsApp({ forceNew });
  // Wait briefly for the QR to be generated so the admin UI can show it immediately.
  const start = Date.now();
  while (Date.now() - start < 8000) {
    const s = whatsappStatus();
    if (s.qrImage || s.state === "connected") return res.json({ ...s, qr: whatsappQr() });
    await new Promise((r) => setTimeout(r, 500));
  }
  const s = whatsappStatus();
  res.json({ ...s, qr: whatsappQr() });
});

export const disconnect = asyncHandler(async (req, res) => {
  const logout = Boolean(req.body?.logout);
  res.json(await disconnectWhatsApp({ logout }));
});

const cleanPhone = (v) => String(v || "").replace(/[^\d]/g, "");

export const testSend = asyncHandler(async (req, res) => {
  const settings = await getSettings().catch(() => null);
  const to = cleanPhone(req.body?.to || settings?.contact?.whatsapp || "9779824380896");
  const text = String(req.body?.text || "Kharcha WhatsApp test: connection is working.").slice(0, 500);
  const out = await sendWhatsAppText({ to, text, userId: req.userId, kind: "test" });
  res.json(out);
});

export const sendEvent = asyncHandler(async (req, res) => {
  const to = cleanPhone(req.body?.to);
  const text = String(req.body?.text || "").slice(0, 1000);
  const kind = String(req.body?.kind || "event").slice(0, 40);
  if (!to) throw new HttpError(400, "WhatsApp number is required.");
  if (!text) throw new HttpError(400, "Message is required.");
  const out = await sendWhatsAppText({ to, text, userId: req.userId, kind });
  res.json(out);
});
