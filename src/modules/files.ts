import { Router } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GoogleAuth } from "google-auth-library";
import { z } from "zod";
import { AppError } from "../common/errors";
const r = Router();
function successResponse<T>(data: T) {
  return { message: "done", data };
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
function bucket() {
  const Bucket = process.env.S3_BUCKET;
  if (!Bucket || !process.env.AWS_REGION)
    throw new AppError(503, "S3 is not configured");
  return Bucket;
}
const client = new S3Client({});
r.post("/files", upload.single("image"), async (req, res) => {
  const f = req.file;
  if (
    !f ||
    !(
      (f.mimetype === "image/png" &&
        f.buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") ||
      (f.mimetype === "image/jpeg" &&
        f.buffer.subarray(0, 3).toString("hex") === "ffd8ff")
    )
  )
    throw new AppError(400, "Use PNG or JPEG");
  const fileId = randomUUID(),
    Key = req.uid + "/" + fileId;
  await client.send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key,
      Body: f.buffer,
      ContentType: f.mimetype,
    }),
  );
  res.status(201).json(successResponse({ fileId, Key }));
});
r.get("/files/:id", async (req, res) => {
  const Key = req.uid + "/" + z.string().uuid().parse(req.params.id);
  res.json(
    successResponse({
      url: await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucket(), Key }),
        { expiresIn: 300 },
      ),
    }),
  );
});
r.delete("/files/:id", async (req, res) => {
  const Key = req.uid + "/" + z.string().uuid().parse(req.params.id);
  await client.send(new DeleteObjectCommand({ Bucket: bucket(), Key }));
  res.sendStatus(204);
});
r.post("/push/test", async (req, res) => {
  const token = z.string().min(10).max(4096).parse(req.body?.token);
  const project = process.env.FIREBASE_PROJECT;
  if (!project) throw new AppError(503, "Firebase is not configured");
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
  });
  await auth.request({
    url: "https://fcm.googleapis.com/v1/projects/" + project + "/messages:send",
    method: "POST",
    data: {
      message: {
        token,
        notification: { title: "Social", body: "Test notification" },
      },
    },
  });
  res.sendStatus(204);
});
export default r;
