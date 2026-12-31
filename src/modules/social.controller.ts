import { Router } from "express";
import { z } from "zod";
import { Post, Comment } from "../DB/models/social";
import * as service from "./social.service";
const r = Router();
const page = z.coerce.number().int().min(1).max(10000).default(1);
r.post("/posts", async (req, res) => {
  res.status(201).json(await service.createPost(req.uid, req.body));
});
r.get("/posts/mine", async (req, res) => {
  res.json(
    await Post.find({ createdBy: req.uid })
      .sort({ _id: -1 })
      .skip((page.parse(req.query.page) - 1) * 20)
      .limit(20),
  );
});
r.get("/feed", async (req, res) => {
  const filter = await service.visible(req.uid);
  const current = page.parse(req.query.page);
  const posts = await Post.find(filter)
    .sort({ _id: -1 })
    .skip((current - 1) * 20)
    .limit(20);
  res.json({ page: current, total: await Post.countDocuments(filter), posts });
});
r.get("/posts/:id", async (req, res) => {
  res.json(await service.readPost(req.uid, req.params.id));
});
r.patch("/posts/:id", async (req, res) => {
  res.json(await service.editPost(req.uid, req.params.id, req.body));
});
r.delete("/posts/:id", async (req, res) => {
  await service.deletePost(req.uid, req.params.id);
  res.sendStatus(204);
});
r.put("/posts/:id/like", async (req, res) => {
  const p = await service.readPost(req.uid, req.params.id);
  const like = z.boolean().parse(req.body?.like);
  res.json(
    await Post.findByIdAndUpdate(
      p.id,
      like ? { $addToSet: { likes: req.uid } } : { $pull: { likes: req.uid } },
      { new: true },
    ),
  );
});
r.post("/comments", async (req, res) => {
  res.status(201).json(await service.addComment(req.uid, req.body));
});
r.get("/posts/:id/comments", async (req, res) => {
  res.json(await service.thread(req.uid, req.params.id));
});
r.get("/comments/:id/replies", async (req, res) => {
  const comment = await service.readComment(req.uid, req.params.id);
  res.json(await service.thread(req.uid, comment.post_id, String(comment.id)));
});
r.get("/comments/:id", async (req, res) => {
  res.json(await service.readComment(req.uid, req.params.id));
});
r.patch("/comments/:id", async (req, res) => {
  res.json(await service.editComment(req.uid, req.params.id, req.body));
});
r.delete("/comments/:id", async (req, res) => {
  await service.removeComment(req.uid, req.params.id);
  res.sendStatus(204);
});
export default r;
