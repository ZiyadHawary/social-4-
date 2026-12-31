import { Schema, model } from "mongoose";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { softDelete } from "../DB/models/base";
import { requireFound } from "../common/errors";
const schema = new Schema({
  notification_id: { type: String, default: () => randomUUID(), unique: true },
  recipient_id: { type: String, required: true, index: true },
  sender_id: { type: String, required: true },
  target_id: { type: String, required: true },
  type: { type: String, required: true },
  is_read: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now },
  isDeleted: Date,
});
schema.virtual("is_seen").get(function () {
  return this.is_read;
});
schema.set("toJSON", { virtuals: true });
schema.plugin(softDelete);
export const Notice = model("Notification", schema);
export async function notify(
  sender_id: string,
  recipient_id: string,
  type: string,
  target_id: string,
) {
  if (sender_id === recipient_id) return;
  const notice = await Notice.create({
    sender_id,
    recipient_id,
    type,
    target_id,
  });
}
export async function clear(ids: string[]) {
  await Notice.updateMany(
    { target_id: { $in: ids } },
    { $set: { isDeleted: new Date() } },
  );
}
export const notifications = Router();
notifications.get("/", async (req, res) => {
  res.json(
    await Notice.find({ recipient_id: req.uid }).sort({ created_at: -1 }),
  );
});
notifications.get("/unseen", async (req, res) => {
  res.json({
    count: await Notice.countDocuments({
      recipient_id: req.uid,
      is_read: false,
    }),
  });
});
notifications.patch("/seen", async (req, res) => {
  await Notice.updateMany(
    { recipient_id: req.uid, is_read: false },
    { is_read: true },
  );
  res.sendStatus(204);
});
notifications.delete("/:id", async (req, res) => {
  requireFound(
    await Notice.findOneAndUpdate(
      { notification_id: req.params.id, recipient_id: req.uid },
      { isDeleted: new Date() },
    ),
  );
  res.sendStatus(204);
});
notifications.patch("/:id/seen", async (req, res) => {
  res.json(
    requireFound(
      await Notice.findOneAndUpdate(
        { notification_id: req.params.id, recipient_id: req.uid },
        { is_read: true },
        { new: true },
      ),
    ),
  );
});
