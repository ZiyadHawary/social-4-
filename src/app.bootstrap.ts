import express, { ErrorRequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { env } from "./config/config.service";
import { authentication } from "./common/middleware/authentication";
import { AppError } from "./common/errors";
import { authRoutes } from "./modules/auth/auth.service";
import users from "./modules/users/users.controller";
import files from "./modules/files";
import social from "./modules/social.controller";
import { notifications } from "./modules/notifications";

export function buildApp(...adapters: Parameters<typeof authRoutes>) {
  const app = express();
  app.use(
    helmet(),
    cors({ origin: env.CORS_ORIGIN }),
    express.json({ limit: "80kb" }),
  );
  app.get("/health", (req, res) => {
    res.json({ ok: true });
  });
  app.use(
    "/auth",
    rateLimit({ windowMs: 60000, limit: 60 }),
    authRoutes(...adapters),
  );
  app.use(authentication);
  app.use("/users", users);
  app.use(files);
  app.use(social);
  app.use("/notifications", notifications);

  app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
  });
  const errors: ErrorRequestHandler = (err, req, res, next) => {
    if (err instanceof ZodError) {
      res
        .status(400)
        .json({
          message: "Invalid input",
          issues: err.issues.map((x) => x.path),
        });
      return;
    }
    if (err instanceof AppError) {
      res.status(err.status).json({ message: err.message });
      return;
    }
    if (err.code === 11000) {
      res.status(409).json({ message: "Duplicate record" });
      return;
    }
    if (err.name === "MulterError" || err.type === "entity.parse.failed") {
      res.status(400).json({ message: "Invalid request" });
      return;
    }
    res.status(500).json({ message: "Request failed" });
  };
  app.use(errors);
  return app;
}
