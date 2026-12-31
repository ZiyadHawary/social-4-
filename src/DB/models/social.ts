import { model, Schema } from "mongoose";
import { softDelete } from "./base";
const fields = {
  content: { type: String, required: true },
  createdBy: { type: String, required: true },
  isDeleted: Date,
};
const postSchema = new Schema(
  {
    ...fields,
    availability: { type: String, default: "public" },
    allowComment: { type: Boolean, default: true },
    likes: [String],
    attachments: [String],
  },
  { timestamps: true },
);
const commentSchema = new Schema(
  {
    ...fields,
    parent_id: { type: String, default: null, index: true },
    post_id: { type: String, required: true, index: true },
  },
  { timestamps: true },
);
postSchema.plugin(softDelete);
commentSchema.plugin(softDelete);
export const Post = model("Post", postSchema);
export const Comment = model("Comment", commentSchema);
