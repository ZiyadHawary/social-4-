import { Router } from "express";
import { z } from "zod";
import { users, profile } from "../../DB/repositories/user.repository";
import { User } from "../../DB/models/user";
import { AppError, requireFound, id } from "../../common/errors";
const router = Router();
const name = z.string().trim().min(1).max(60);
const changes = z
  .object({
    fName: name,
    lName: name,
    gender: name,
    phone: z.string().max(25),
    bio: z.string().max(300),
    profileImage: z.string().url(),
    isPrivate: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0);
router.get("/me", async (req, res) => {
  res.json(profile(await users.get(req.uid), req.uid));
});
router.patch("/me", async (req, res) => {
  const data = changes.parse(req.body);
  const user = requireFound(
    await User.findByIdAndUpdate(req.uid, { $set: data }, { new: true }),
  );
  res.json(profile(user, req.uid));
});
router.get("/search", async (req, res) => {
  const q = name.parse(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(q, "i");
  const found = await User.find({
    isConfirmed: true,
    _id: { $ne: req.uid },
    $or: [{ fName: match }, { lName: match }],
  }).limit(30);
  res.json(found.map((u) => profile(u, req.uid)));
});
router.get("/suggestions", async (req, res) => {
  const found = await User.find({
    _id: { $ne: req.uid },
    isConfirmed: true,
    followers: { $ne: req.uid },
    requests: { $ne: req.uid },
  }).limit(10);
  res.json(found.map((u) => profile(u, req.uid)));
});
router.get("/following", async (req, res) => {
  res.json(
    (await User.find({ followers: req.uid })).map((u) => profile(u, req.uid)),
  );
});
router.get("/:id", async (req, res) => {
  const u = await users.get(req.params.id);
  if (!u.isConfirmed) throw new AppError(404, "Not found");
  res.json(profile(u, req.uid));
});
router.post("/:id/follow", async (req, res) => {
  const target = await users.get(req.params.id);
  if (!target.isConfirmed || target.id === req.uid)
    throw new AppError(400, "Invalid follow");
  if (target.followers.includes(req.uid))
    throw new AppError(409, "Already following");
  if (target.isPrivate)
    await User.updateOne(
      { _id: target.id },
      { $addToSet: { requests: req.uid } },
    );
  else
    await User.updateOne(
      { _id: target.id },
      { $addToSet: { followers: req.uid }, $pull: { requests: req.uid } },
    );
  res.json({ pending: target.isPrivate });
});
router.patch("/requests/:id", async (req, res) => {
  const who = id.parse(req.params.id),
    accept = z.boolean().parse(req.body?.accept);
  requireFound(
    await User.findOneAndUpdate(
      { _id: req.uid, requests: who },
      {
        $pull: { requests: who },
        ...(accept ? { $addToSet: { followers: who } } : {}),
      },
    ),
  );
  res.sendStatus(204);
});
router.delete("/:id/follow", async (req, res) => {
  requireFound(
    await User.findByIdAndUpdate(id.parse(req.params.id), {
      $pull: { requests: req.uid, followers: req.uid },
    }),
  );
  res.sendStatus(204);
});
export default router;
