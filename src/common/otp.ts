import { createHmac, randomInt } from "node:crypto";
import { createClient } from "redis";
import nodemailer from "nodemailer";
import { env } from "../config/config.service";
import { Code } from "../DB/models/user";
import { AppError } from "./errors";
export const redis = env.REDIS_URL
  ? createClient({ url: env.REDIS_URL })
  : null;
redis?.on("error", () => console.error("Redis unavailable"));
const digest = (value: string) =>
  createHmac("sha256", env.JWT_SECRET).update(value).digest("hex");
export async function deliver(email: string, purpose: string, code: string) {
  if (!env.SMTP_URL || !env.MAIL_FROM)
    throw new AppError(503, "Configure email delivery");
  await nodemailer
    .createTransport(env.SMTP_URL)
    .sendMail({
      from: env.MAIL_FROM,
      to: email,
      subject: purpose,
      text: "Your code is " + code + ". Valid for 10 minutes.",
    });
}
export async function issue(
  email: string,
  purpose: string,
  send: typeof deliver,
) {
  const code = String(randomInt(100000, 1000000)),
    key = "social:" + purpose + ":" + email;
  const value = digest(key + code);
  if (redis) await redis.set(key, value, { EX: 600 });
  else
    await Code.findOneAndUpdate(
      { key },
      { digest: value, expires: new Date(Date.now() + 600000) },
      { upsert: true },
    );
  await send(email, purpose, code);
}
export async function consume(email: string, purpose: string, code: string) {
  const key = "social:" + purpose + ":" + email,
    value = digest(key + code);
  const ok = redis
    ? await redis.eval(
        "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end",
        { keys: [key], arguments: [value] },
      )
    : await Code.findOneAndDelete({
        key,
        digest: value,
        expires: { $gt: new Date() },
      });
  if (!ok) throw new AppError(400, "Invalid or expired code");
}
