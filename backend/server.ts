import express from "express";
import type { ErrorRequestHandler } from "express";
import { Environment } from "./configuration/Environment.js";
import { ApiError } from "./errors/ApiError.js";
import { decodeAccessToken } from "./middleware/authentication.js";
import authRoutes from "./routes/authRoutes.js";
import equipmentRoutes from "./routes/equipmentRoutes.js";
import mediaRoutes from "./routes/mediaRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import { ObjectStorageService } from "./services/external_services/ObjectStorageService.js";
import cors from "cors";

const app = express();
const objectStorage = new ObjectStorageService();

app.use(cors());
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use(decodeAccessToken);
app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});
app.use("/auth", authRoutes);
app.use("/equipment", equipmentRoutes);
app.use("/media/images", mediaRoutes);
app.use("/posts", postRoutes);
app.use("/users", userRoutes);

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    response.status(error.status).json({ error: error.message });
    return;
  }

  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "P2002") {
      response.status(409).json({ error: "A record with that value already exists" });
      return;
    }
    if (error.code === "P2025") {
      response.status(404).json({ error: "Resource not found" });
      return;
    }
    if (typeof error.code === "string" && error.code.startsWith("LIMIT_")) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      response.status(status).json({
        error: status === 413 ? "Image exceeds the 15 MB limit" : "Invalid image upload",
      });
      return;
    }
  }

  if (error && typeof error === "object" && "status" in error) {
    const status = error.status;
    if (status === 400 || status === 413) {
      response.status(status).json({ error: status === 413 ? "Request body is too large" : "Invalid request" });
      return;
    }
  }

  console.error("Request failed", error);
  response.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);

for (let attempt = 1; attempt <= 10; attempt += 1) {
  try {
    await Promise.all([
      objectStorage.ensureBucketExistsAndIsPublic(),
      objectStorage.ensurePrivateBucketExists(),
    ]);
    break;
  } catch (error) {
    if (attempt === 10) throw error;
    console.warn(`Object storage is not ready yet (attempt ${attempt}/10)`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const server = app.listen(Environment.PORT, "0.0.0.0", () => {
  console.info(`Backend listening on port ${Environment.PORT}`);
});

server.once("error", (error) => {
  console.error("Backend server failed to start", error);
  process.exitCode = 1;
});
