import { User } from "../models/user";
import { id, requireFound } from "../../common/errors";
export class UserRepository {
  async get(value: unknown) {
    return requireFound(await User.findById(id.parse(value)));
  }
  byEmail(email: string) {
    return User.findOne({ email });
  }
}
export const users = new UserRepository();
export type Account = Awaited<ReturnType<typeof users.get>>;
export function profile(u: Account, viewer: string) {
  const basic = {
    id: u.id,
    fName: u.fName,
    lName: u.lName,
    isPrivate: u.isPrivate,
    profileImage: u.profileImage,
  };
  if (u.id === viewer)
    return {
      ...basic,
      email: u.email,
      phone: u.phone,
      gender: u.gender,
      bio: u.bio,
      followers: u.followers,
      requests: u.requests,
    };
  if (u.isPrivate && !u.followers.includes(viewer)) return basic;
  return { ...basic, bio: u.bio, followerCount: u.followers.length };
}
