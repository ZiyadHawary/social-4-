import mongoose from "mongoose";
import { createServer } from "node:http";
import { buildApp } from "./app.bootstrap";
import { env } from "./config/config.service";
import { redis } from "./common/otp";

async function start() {
  await mongoose.connect(env.DB_URI, { serverSelectionTimeoutMS: 5000 });
  await redis?.connect();
  const server = createServer(buildApp());

  server.listen(env.PORT, () => console.log("Listening on", env.PORT));
}
start().catch(() => {
  console.error("Startup failed. Check MongoDB and service configuration.");
  process.exit(1);
});
