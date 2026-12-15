import User from "../models/User.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { hashPassword, comparePassword } from "../utils/hashPw.js";
import { signToken } from "../utils/jwt.js";
import { validateSignup } from "../utils/validate.js";
import { uploadImage, destroyImage } from "../config/cloudinary.js";
import { ensureAdmin, isAdminEmail } from "../services/admin.js";
import { sendWhatsAppText } from "../services/whatsapp.js";
import { getSettings } from "../services/siteSettings.js";

export const signup = asyncHandler(async (req, res) => {
  await ensureAdmin();
  const err = validateSignup(req.body);
  if (err) throw new HttpError(400, err);
  const email = req.body.email.trim().toLowerCase();
  if (await User.exists({ email })) throw new HttpError(409, "This email is already registered. Log in instead.");
  const whatsapp = String(req.body?.whatsapp || "").replace(/[^\d]/g, "").slice(0, 20);
  const user = await User.create({ name: req.body.name.trim().slice(0, 60), email, password: await hashPassword(req.body.password), whatsapp });
  // Optional WhatsApp confirmation (only if user provided number and WA is connected). Never blocks signup.
  if (whatsapp) {
    sendWhatsAppText({
      to: whatsapp,
      userId: user.id,
      kind: "signup",
      text: `Kharcha: Welcome ${user.name}! Your account was created successfully. You can now track expenses, budgets, and receipts.`,
    }).catch(() => {});
  }
  res.status(201).json({ ok: true });
});

export const login = asyncHandler(async (req, res) => {
  await ensureAdmin();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await comparePassword(req.body?.password, user.password))) throw new HttpError(401, "Wrong email or password.");
  const safe = user.toJSON();
  safe.isAdmin = isAdminEmail(user.email);
  // Optional login alert (max 5-10/day total per user enforced by WhatsApp service). Never blocks login.
  const to = user.whatsapp || "";
  if (to) {
    sendWhatsAppText({
      to,
      userId: user.id,
      kind: "login",
      text: `Kharcha: Login successful for ${user.name}. If this wasn't you, please change your password.`,
    }).catch(() => {});
  }
  res.json({ token: signToken(user.id), user: safe });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, "Please log in again.");
  const safe = user.toJSON();
  safe.isAdmin = isAdminEmail(user.email);
  res.json(safe);
});

// PUT /api/users/me  (multipart: optional "photo" file, optional "name")
export const updateProfile = asyncHandler(async (req, res) => {
  const current = await User.findById(req.userId).select("+photoPublicId");
  if (!current) throw new HttpError(401, "Please log in again.");

  const set = {};
  if (typeof req.body?.name === "string" && req.body.name.trim()) set.name = req.body.name.trim().slice(0, 60);

  if (req.file) {
    const uploaded = await uploadImage(req.file.buffer, "kharcha/avatars");
    if (uploaded) {
      set.photo = uploaded.url;
      set.photoPublicId = uploaded.publicId;
      if (current.photoPublicId) await destroyImage(current.photoPublicId);
    } else {
      // Local fallback when Cloudinary credentials are absent.
      set.photo = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
    }
  }

  const user = await User.findByIdAndUpdate(req.userId, set, { new: true });
  res.json(user);
});

export const removePhoto = asyncHandler(async (req, res) => {
  const current = await User.findById(req.userId).select("+photoPublicId");
  if (!current) throw new HttpError(401, "Please log in again.");
  if (current.photoPublicId) await destroyImage(current.photoPublicId);
  res.json(await User.findByIdAndUpdate(req.userId, { photo: null, photoPublicId: null }, { new: true }));
});
