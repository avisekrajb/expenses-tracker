import fs from "fs";
import path from "path";
import pino from "pino";
import QRCode from "qrcode";
import {
  makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import User from "../models/User.js";

function pickAuthDir() {
  const preferred = process.env.WA_AUTH_DIR || (process.env.VERCEL ? path.join("/tmp", "wa-auth") : path.join(process.cwd(), ".wa-auth"));
  try { fs.mkdirSync(preferred, { recursive: true }); return preferred; } catch {}
  const fallback = path.join(process.env.TMPDIR || process.env.TEMP || "/tmp", "wa-auth");
  try { fs.mkdirSync(fallback, { recursive: true }); return fallback; } catch {}
  return preferred;
}
const AUTH_DIR = pickAuthDir();
const META_FILE = path.join(AUTH_DIR, "session-meta.json");
const MAX_PER_DAY = Math.max(1, Math.min(10, Number(process.env.WA_DAILY_LIMIT || 8)));
const hardMax = 10;
const SESSION_DAYS = Math.max(1, Number(process.env.WA_SESSION_DAYS || 15));

let sock = null;
let qrData = null;
let qrImageDataUrl = null;
let status = { state: "disconnected", detail: "Not connected", me: null, qr: null, qrImage: null, updatedAt: null, linkedAt: null, expiresAt: null };
let connecting = null;

const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const cleanPhone = (v) => String(v || "").replace(/[^\d]/g, "");
const jidFor = (phone) => {
  const p = cleanPhone(phone);
  return p ? `${p}@s.whatsapp.net` : "";
};

function readMeta() {
  try { return JSON.parse(fs.readFileSync(META_FILE, "utf8")); } catch { return {}; }
}
function writeMeta(meta) {
  try { fs.mkdirSync(AUTH_DIR, { recursive: true }); fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2)); } catch {}
}
function sessionExpiry(linkedAt) {
  if (!linkedAt) return null;
  const d = new Date(linkedAt);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() + SESSION_DAYS);
  return d.toISOString();
}
function loadLinkedMeta() {
  const meta = readMeta();
  const linkedAt = meta.linkedAt || null;
  return { linkedAt, expiresAt: sessionExpiry(linkedAt) };
}

function setStatus(patch) {
  status = { ...status, ...patch, updatedAt: new Date().toISOString() };
}

// Render the Baileys pairing QR string into a real QR image (data URL).
// The qrserver.com fallback used in the client encodes the string as text,
// which WhatsApp cannot scan.
async function refreshQrImage() {
  try {
    qrImageDataUrl = qrData
      ? await QRCode.toDataURL(qrData, { width: 520, margin: 1, errorCorrectionLevel: "M" })
      : null;
  } catch {
    qrImageDataUrl = null;
  }
}

const withTimeout = (promise, ms, fallback) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]);

export function whatsappStatus() {
  const meta = status.linkedAt ? { linkedAt: status.linkedAt, expiresAt: status.expiresAt } : loadLinkedMeta();
  return { ...status, ...meta, sessionDays: SESSION_DAYS, hasQr: Boolean(qrData), qrImage: qrImageDataUrl, dailyLimit: MAX_PER_DAY, hardMaxPerDay: hardMax };
}

export function whatsappQr() {
  return qrData;
}

async function ensureAuthDir() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
}

export async function connectWhatsApp({ forceNew = false } = {}) {
  if (sock && status.state === "connected") return whatsappStatus();
  if (connecting) return connecting;
  connecting = (async () => {
    await ensureAuthDir();
    if (forceNew) {
      try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch {}
      await ensureAuthDir();
    }
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await withTimeout(fetchLatestBaileysVersion(), 5000, { version: undefined }).catch(() => ({ version: undefined }));
    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: "silent" }),
      browser: ["Kharcha", "Chrome", "1.0"],
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", async (u) => {
      const { connection, lastDisconnect, qr } = u;
      if (qr) {
        qrData = qr;
        await refreshQrImage();
        setStatus({ state: "qr", detail: "Scan this QR in WhatsApp (Linked Devices).", qr, me: null, qrImage: qrImageDataUrl });
      }
      if (connection === "open") {
        qrData = null;
        await refreshQrImage();
        const me = sock?.user?.id?.split(":")[0] || sock?.user?.id || null;
        const meta = loadLinkedMeta();
        const linkedAt = meta.linkedAt || new Date().toISOString();
        const expiresAt = sessionExpiry(linkedAt);
        writeMeta({ linkedAt, me, expiresAt, sessionDays: SESSION_DAYS });
        setStatus({ state: "connected", detail: `WhatsApp connected. Session active for ${SESSION_DAYS} days (no auto-disconnect).`, qr: null, me, qrImage: null, linkedAt, expiresAt });
        // Notify the linked WhatsApp number (admin) once on link.
        try {
          const notifyTo = me || cleanPhone(process.env.ADMIN_NOTIFY_WHATSAPP || process.env.ADMIN_WHATSAPP || "");
          if (notifyTo && !meta.linkedAt) {
            await sock.sendMessage(jidFor(notifyTo), { text: `Kharcha: WhatsApp device linked successfully ✅\nSession will stay active for ${SESSION_DAYS} days (no auto-disconnect).` });
          }
        } catch {}
      }
      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        qrData = null;
        await refreshQrImage();
        sock = null;
        const meta = loadLinkedMeta();
        setStatus({
          state: loggedOut ? "logged_out" : "disconnected",
          detail: loggedOut ? "Logged out. Scan QR again." : `Disconnected (${code || "unknown"}). Reconnecting automatically (no auto-disconnect).`,
          qr: null, qrImage: null, me: null,
          linkedAt: meta.linkedAt || status.linkedAt || null,
          expiresAt: meta.expiresAt || status.expiresAt || null,
        });
        if (!loggedOut) {
          // Auto-reconnect so the session stays active (no auto-disconnect).
          setTimeout(() => { connectWhatsApp().catch(() => {}); }, 3000);
        }
      }
    });
    setStatus({ state: "connecting", detail: "Connecting to WhatsApp...", qr: null });
    return whatsappStatus();
  })().finally(() => { connecting = null; });
  return connecting;
}

export async function disconnectWhatsApp({ logout = false } = {}) {
  try { if (logout && sock) await sock.logout(); } catch {}
  try { sock?.end?.(new Error("disconnect")); } catch {}
  sock = null;
  qrData = null;
  await refreshQrImage();
  if (logout) {
    try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch {}
  }
  setStatus({ state: "disconnected", detail: logout ? "Logged out and session cleared." : "Disconnected.", qr: null, qrImage: null, me: null });
  return whatsappStatus();
}

async function canSendForUser(userId) {
  if (!userId) return { ok: true, remaining: MAX_PER_DAY };
  const user = await User.findById(userId).select("waDay waCount");
  if (!user) return { ok: false, reason: "User not found." };
  const today = ymd();
  const count = user.waDay === today ? Number(user.waCount || 0) : 0;
  const limit = Math.min(MAX_PER_DAY, hardMax);
  if (count >= limit) return { ok: false, reason: `Daily WhatsApp limit reached (${limit}/day).`, remaining: 0, count, limit };
  return { ok: true, remaining: limit - count, count, limit, user };
}

async function markSent(userId) {
  if (!userId) return;
  const today = ymd();
  const user = await User.findById(userId).select("waDay waCount");
  if (!user) return;
  const sameDay = user.waDay === today;
  user.waDay = today;
  user.waCount = sameDay ? Number(user.waCount || 0) + 1 : 1;
  await user.save();
}

async function ensureConnected() {
  if (sock && status.state === "connected") return;
  await connectWhatsApp();
  const start = Date.now();
  while (Date.now() - start < 8000) {
    if (sock && status.state === "connected") return;
    if (status.state === "qr") throw new Error("WhatsApp not connected. Ask admin to scan the QR.");
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!(sock && status.state === "connected")) throw new Error(status.detail || "WhatsApp not connected.");
}

export async function sendWhatsAppText({ to, text, userId = null, kind = "general" }) {
  const phone = cleanPhone(to);
  if (!phone) throw new Error("Valid WhatsApp number is required.");
  if (!String(text || "").trim()) throw new Error("Message is empty.");
  const limit = await canSendForUser(userId);
  if (!limit.ok) throw new Error(limit.reason);
  await ensureConnected();
  const jid = jidFor(phone);
  await sock.sendMessage(jid, { text: String(text).slice(0, 4000) });
  await markSent(userId);
  return { ok: true, to: phone, kind, remaining: Math.max(0, (limit.remaining ?? MAX_PER_DAY) - 1) };
}

export async function sendWhatsAppDocument({ to, fileBuffer, fileName, mimeType = "application/octet-stream", caption = "", userId = null, kind = "document" }) {
  const phone = cleanPhone(to);
  if (!phone) throw new Error("Valid WhatsApp number is required.");
  if (!fileBuffer || !fileBuffer.length) throw new Error("File is empty.");
  const limit = await canSendForUser(userId);
  if (!limit.ok) throw new Error(limit.reason);
  await ensureConnected();
  const jid = jidFor(phone);
  await sock.sendMessage(jid, {
    document: Buffer.isBuffer(fileBuffer) ? fileBuffer : Buffer.from(fileBuffer),
    mimetype: mimeType,
    fileName: fileName || "kharcha-report",
    caption: String(caption || "").slice(0, 1000),
  });
  await markSent(userId);
  return { ok: true, to: phone, kind, remaining: Math.max(0, (limit.remaining ?? MAX_PER_DAY) - 1) };
}

export function waDailyLimit() {
  return { limit: Math.min(MAX_PER_DAY, hardMax), hardMax };
}

// On persistent hosts, restore an existing linked session automatically (no auto-disconnect).
if (!process.env.VERCEL) {
  try {
    if (fs.existsSync(path.join(AUTH_DIR, "creds.json"))) {
      connectWhatsApp().catch(() => {});
    }
  } catch {}
}
