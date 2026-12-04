import mongoose from "mongoose";
import SavingsGoal from "../models/SavingsGoal.js";
import { asyncHandler, HttpError } from "../middleware/error.js";
import { validateGoal } from "../utils/validate.js";

const checkId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid goal id.");
};

export const list = asyncHandler(async (req, res) => {
  res.json(await SavingsGoal.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(200));
});

export const create = asyncHandler(async (req, res) => {
  const { error, data } = validateGoal(req.body);
  if (error) throw new HttpError(400, error);
  res.status(201).json(await SavingsGoal.create({ ...data, userId: req.userId }));
});

export const update = asyncHandler(async (req, res) => {
  checkId(req.params.id);
  const { error, data } = validateGoal(req.body);
  if (error) throw new HttpError(400, error);
  const doc = await SavingsGoal.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: data },
    { new: true }
  );
  if (!doc) throw new HttpError(404, "Savings goal not found.");
  res.json(doc);
});

export const remove = asyncHandler(async (req, res) => {
  checkId(req.params.id);
  const result = await SavingsGoal.deleteOne({ _id: req.params.id, userId: req.userId });
  if (!result.deletedCount) throw new HttpError(404, "Savings goal not found.");
  res.json({ ok: true });
});
