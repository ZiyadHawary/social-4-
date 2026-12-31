import { Schema, model } from "mongoose";
import { softDelete } from "./base";
const userSchema = new Schema(
  {
    fName: { type: String, required: true },
    lName: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: String,
    googleId: String,
    phone: String,
    gender: String,
    profileImage: String,
    bio: String,
    isConfirmed: { type: Boolean, default: false },
    isPrivate: { type: Boolean, default: false },
    followers: [String],
    requests: [String],
    isDeleted: Date,
  },
  { timestamps: true },
);
userSchema.plugin(softDelete);
export const User = model("User", userSchema);
export const Session = model(
  "Session",
  new Schema({
    userId: { type: String, required: true },
    refreshId: String,
    expires: { type: Date, expires: 0 },
  }),
);
export const Code = model(
  "Code",
  new Schema({
    key: { type: String, unique: true },
    digest: String,
    expires: { type: Date, expires: 0 },
  }),
);
