import { notify, clear } from "./notifications";
import { z } from "zod";
import { Post, Comment } from "../DB/models/social";
import { User } from "../DB/models/user";
import { AppError, id, requireFound } from "../common/errors";
export const content = z.string().trim().min(1).max(5000);
const postInput = z
  .object({
    content,
    availability: z.enum(["public", "friends", "onlyMe"]).optional(),
    allowComment: z.boolean().optional(),
    attachments: z.array(z.string().uuid()).max(5).optional(),
  })
  .strict();
export async function createPost(uid: string, body: unknown) {
  return Post.create({ ...postInput.parse(body), createdBy: uid });
}
export async function visible(uid: string) {
  const following = (await User.find({ followers: uid })).map(
    (u) => u.id as string,
  );
  const publicIds = (
    await User.find({ isPrivate: false, isConfirmed: true })
  ).map((u) => u.id as string);
  return {
    $or: [
      { createdBy: uid },
      {
        availability: "public",
        createdBy: { $in: [...publicIds, ...following] },
      },
      { availability: "friends", createdBy: { $in: following } },
    ],
  };
}
export async function readPost(uid: string, key: unknown) {
  return requireFound(
    await Post.findOne({ _id: id.parse(key), ...(await visible(uid)) }),
  );
}
export async function editPost(uid: string, key: unknown, body: unknown) {
  const update = postInput
    .partial()
    .strict()
    .refine((x) => Object.keys(x).length > 0)
    .parse(body);
  return requireFound(
    await Post.findOneAndUpdate(
      { _id: id.parse(key), createdBy: uid },
      { $set: update },
      { new: true },
    ),
  );
}
export async function deletePost(uid: string, key: unknown) {
  const post = requireFound(
    await Post.findOne({ _id: id.parse(key), createdBy: uid }),
  );
  const now = new Date();
  await clear(
    (await Comment.find({ post_id: post.id })).map((c) => String(c.id)),
  );
  await Post.updateOne({ _id: post.id }, { $set: { isDeleted: now } });
  await Comment.updateMany({ post_id: post.id }, { $set: { isDeleted: now } });
}
const commentInput = z
  .object({ post_id: id, content, parent_id: id.nullish() })
  .strict();
export async function addComment(uid: string, body: unknown) {
  const data = commentInput.parse(body);
  const post = await readPost(uid, data.post_id);
  if (!post.allowComment) throw new AppError(403, "Comments disabled");
  const parent = data.parent_id
    ? requireFound(
        await Comment.findOne({ _id: data.parent_id, post_id: data.post_id }),
      )
    : null;
  const comment = await Comment.create({ ...data, createdBy: uid });
  await notify(
    uid,
    parent?.createdBy ?? post.createdBy,
    parent ? "reply" : "comment",
    comment.id,
  );
  return comment;
}
export async function readComment(uid: string, key: unknown) {
  const comment = requireFound(await Comment.findById(id.parse(key)));
  await readPost(uid, comment.post_id);
  return comment;
}
export async function editComment(uid: string, key: unknown, body: unknown) {
  const comment = await readComment(uid, key);
  const update = z.object({ content }).strict().parse(body);
  return requireFound(
    await Comment.findOneAndUpdate(
      { _id: comment.id, createdBy: uid },
      update,
      { new: true },
    ),
  );
}
export async function removeComment(uid: string, key: unknown) {
  const comment = await readComment(uid, key);
  const post = await readPost(uid, comment.post_id);
  if (uid !== comment.createdBy && uid !== post.createdBy)
    throw new AppError(403, "Cannot delete this comment");
  const ids = [String(comment.id)];
  let batch = ids.slice();
  while (batch.length) {
    const children = await Comment.find({
      parent_id: { $in: batch },
      post_id: comment.post_id,
    });
    batch = children.map((child) => String(child.id));
    ids.push(...batch);
  }
  await Comment.updateMany(
    { _id: { $in: ids } },
    { $set: { isDeleted: new Date() } },
  );
  await clear(ids);
}

export async function thread(uid: string, key: unknown, root?: string) {
  const post = await readPost(uid, key);
  const docs = await Comment.find({ post_id: post.id }).sort({ _id: 1 }).lean();
  type Item = (typeof docs)[number] & { replies: Item[] };
  const map = new Map<string, Item>();
  for (const doc of docs) map.set(String(doc._id), { ...doc, replies: [] });
  const roots: Item[] = [];
  for (const item of map.values()) {
    if (item.parent_id) map.get(item.parent_id)?.replies.push(item);
    else roots.push(item);
  }
  return root ? requireFound(map.get(root)).replies : roots;
}
