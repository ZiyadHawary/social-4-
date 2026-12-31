import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/config.service";
import { Session, User } from "../../DB/models/user";
import { AppError } from "../errors";
declare global {
  namespace Express {
    interface Request {
      uid: string;
      sid: string;
    }
  }
}
export function decode(token: string, kind: string) {
  try {
    const claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (
      typeof claims === "string" ||
      claims.kind !== kind ||
      !claims.sub ||
      !claims.sid
    )
      throw Error();
    return { uid: claims.sub, sid: String(claims.sid), jti: claims.jti };
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
}
export async function authorize(header?: string) {
  const auth = decode(header?.match(/^Bearer (\S+)$/)?.[1] || "", "access");
  if (
    !(await Session.exists({
      _id: auth.sid,
      userId: auth.uid,
      expires: { $gt: new Date() },
    })) ||
    !(await User.exists({ _id: auth.uid, isConfirmed: true }))
  )
    throw new AppError(401, "Session ended");
  return auth;
}
export const authentication: RequestHandler = async (req, res, next) => {
  const auth = await authorize(req.get("authorization"));
  req.uid = auth.uid;
  req.sid = auth.sid;
  next();
};
