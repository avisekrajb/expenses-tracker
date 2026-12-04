import mongoose from "mongoose";

// User-owned savings targets. Money is added manually, so goals work for any
// currency/account without needing bank access.
const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, maxlength: 60 },
    target: { type: Number, required: true, min: 0.01 },
    saved: { type: Number, default: 0, min: 0 },
    deadline: { type: String, default: null }, // YYYY-MM-DD, optional
    note: { type: String, default: "", maxlength: 160 },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_d, r) => {
        r.id = r._id.toString();
        delete r._id;
        delete r.userId;
        return r;
      },
    },
  }
);
goalSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model("SavingsGoal", goalSchema);
