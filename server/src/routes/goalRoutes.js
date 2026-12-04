import { Router } from "express";
import auth from "../middleware/auth.js";
import { requireFeature } from "../middleware/featureGate.js";
import { list, create, update, remove } from "../controllers/goalController.js";

const router = Router();
router.use(auth);
const canEdit = requireFeature("savingsGoals");
router.get("/", list); // readable even while disabled, so saved goals are never lost
router.post("/", canEdit, create);
router.put("/:id", canEdit, update);
router.delete("/:id", canEdit, remove);
export default router;
