import { Router } from "express";
import multer from "multer";
import auth from "../middleware/auth.js";
import adminOnly from "../middleware/admin.js";
import { getAdminSettings, patchAdminSettings, uploadLogo, uploadDonationQr } from "../controllers/adminSettingsController.js";
import { listRequests, review, listOverrides, revoke } from "../controllers/featureRequestController.js";
import { listDonations, reviewDonation } from "../controllers/donationAdminController.js";
import { listMessages, reviewMessage, removeMessage } from "../controllers/contactController.js";
import { listAnnouncements, createAnnouncement, removeAnnouncement } from "../controllers/announcementController.js";
import * as wa from "../controllers/whatsappController.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 } });
const uploadNotice = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

router.use(auth, adminOnly);

router.get("/settings", getAdminSettings);
router.put("/settings", patchAdminSettings);
router.post("/logo", upload.single("logo"), uploadLogo);
router.post("/donation-qr", upload.single("qr"), uploadDonationQr);

router.get("/requests", listRequests);
router.patch("/requests/:id", review);
router.get("/overrides", listOverrides);
router.delete("/overrides/:id", revoke);

router.get("/donations", listDonations);
router.patch("/donations/:id", reviewDonation);

router.get("/messages", listMessages);
router.patch("/messages/:id", reviewMessage);
router.delete("/messages/:id", removeMessage);

router.get("/announcements", listAnnouncements);
router.post("/announcements", uploadNotice.single("image"), createAnnouncement);
router.delete("/announcements/:id", removeAnnouncement);

router.get("/whatsapp/status", wa.status);
router.get("/whatsapp/qr", wa.qr);
router.post("/whatsapp/connect", wa.connect);
router.post("/whatsapp/disconnect", wa.disconnect);
router.post("/whatsapp/test", wa.testSend);

export default router;
