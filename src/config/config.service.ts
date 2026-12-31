import "dotenv/config";
import { z } from "zod";
export const env = z
  .object({
    PORT: z.coerce.number().default(3000),
    DB_URI: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    SMTP_URL: z.string().optional(),
    MAIL_FROM: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    REDIS_URL: z.string().optional(),
    CORS_ORIGIN: z.string().default("http://localhost:4200"),
  })
  .parse(process.env);
