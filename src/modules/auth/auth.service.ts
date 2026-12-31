import { Router } from "express";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/config.service";
import { User, Session } from "../../DB/models/user";
import { users } from "../../DB/repositories/user.repository";
import { AppError } from "../../common/errors";
import { authentication, decode } from "../../common/middleware/authentication";
import { issue, consume, deliver } from "../../common/otp";
const email = z.string().trim().email().toLowerCase();
const password = z
  .string()
  .min(8)
  .refine((x) => Buffer.byteLength(x) <= 72);
const name = z.string().trim().min(1).max(60);
const login = z.object({ email, password }).strict();
const signup = login
  .extend({
    fName: name,
    lName: name,
    cPassword: z.string(),
    phone: z.string().max(25).optional(),
    gender: name.optional(),
  })
  .refine((x) => x.password === x.cPassword, "Passwords must match");
const verify = z.object({ email, code: z.string().regex(/^\d{6}$/) }).strict();
function tokens(uid: string, sid: string, jti: string) {
  return {
    accessToken: jwt.sign({ sub: uid, sid, kind: "access" }, env.JWT_SECRET, {
      expiresIn: "15m",
    }),
    refreshToken: jwt.sign(
      { sub: uid, sid, kind: "refresh", jti },
      env.JWT_SECRET,
      { expiresIn: "7d" },
    ),
  };
}
async function session(uid: string) {
  const jti = randomUUID();
  const row = await Session.create({
    userId: uid,
    refreshId: jti,
    expires: new Date(Date.now() + 604800000),
  });
  return tokens(uid, row.id, jti);
}
async function googleProfile(idToken: string) {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError(503, "Configure Google client");
  try {
    const ticket = await new OAuth2Client().verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p?.email_verified || !p.email || !p.sub) throw Error();
    return {
      googleId: p.sub,
      email: p.email.toLowerCase(),
      fName: p.given_name || "Google",
      lName: p.family_name || "User",
    };
  } catch {
    throw new AppError(401, "Invalid Google identity");
  }
}
export function authRoutes(send = deliver, google = googleProfile) {
  const r = Router();
  r.post("/signup", async (req, res) => {
    const { cPassword, ...data } = signup.parse(req.body);
    if (await users.byEmail(data.email))
      throw new AppError(409, "Email already registered");
    const u = await User.create({
      ...data,
      password: await bcrypt.hash(data.password, 12),
    });
    await issue(u.email, "confirm", send);
    res.status(201).json({ id: u.id, message: "Verify your email" });
  });
  for (const purpose of ["confirm", "reset"]) {
    r.post(purpose === "confirm" ? "/resend" : "/forgot", async (req, res) => {
      const { email: e } = z.object({ email }).strict().parse(req.body);
      const u = await users.byEmail(e);
      if (u?.password && u.isConfirmed === (purpose === "reset"))
        await issue(e, purpose, send);
      res.json({ message: "If eligible, check your email" });
    });
  }
  r.post("/confirm", async (req, res) => {
    const data = verify.parse(req.body);
    await consume(data.email, "confirm", data.code);
    await User.updateOne({ email: data.email }, { isConfirmed: true });
    res.sendStatus(204);
  });
  r.post("/login", async (req, res) => {
    const data = login.parse(req.body),
      u = await users.byEmail(data.email);
    if (!u?.password || !(await bcrypt.compare(data.password, u.password)))
      throw new AppError(401, "Invalid login");
    if (!u.isConfirmed) throw new AppError(403, "Verify your email");
    res.json(await session(u.id));
  });
  r.post("/google", async (req, res) => {
    const info = await google(z.string().min(1).parse(req.body?.idToken));
    const u =
      (await users.byEmail(info.email)) ||
      (await User.create({ ...info, isConfirmed: true }));
    if (u.googleId !== info.googleId)
      throw new AppError(409, "Different sign-in provider");
    res.json(await session(u.id));
  });
  r.post("/refresh", async (req, res) => {
    const { uid, sid, jti } = decode(
      z.string().parse(req.body?.refreshToken),
      "refresh",
    );
    const next = randomUUID();
    const row = await Session.findOneAndUpdate(
      { _id: sid, userId: uid, refreshId: jti, expires: { $gt: new Date() } },
      { refreshId: next },
    );
    if (!row || !(await User.exists({ _id: uid })))
      throw new AppError(401, "Session ended");
    res.json(tokens(uid, sid, next));
  });
  r.post("/logout", authentication, async (req, res) => {
    await Session.deleteOne({ _id: req.sid });
    res.sendStatus(204);
  });
  r.post("/reset", async (req, res) => {
    const data = verify.extend({ password }).parse(req.body);
    await consume(data.email, "reset", data.code);
    const u = await User.findOneAndUpdate(
      { email: data.email },
      { password: await bcrypt.hash(data.password, 12) },
    );
    if (u) await Session.deleteMany({ userId: u.id });
    res.sendStatus(204);
  });
  r.post("/logout-all", authentication, async (req, res) => {
    await Session.deleteMany({ userId: req.uid });
    res.sendStatus(204);
  });
  r.patch("/password", authentication, async (req, res) => {
    const body = z
      .object({ oldPassword: password, password })
      .strict()
      .parse(req.body);
    const u = await users.get(req.uid);
    if (!u.password || !(await bcrypt.compare(body.oldPassword, u.password)))
      throw new AppError(401, "Invalid password");
    u.password = await bcrypt.hash(body.password, 12);
    await u.save();
    await Session.deleteMany({ userId: req.uid });
    res.sendStatus(204);
  });
  return r;
}
