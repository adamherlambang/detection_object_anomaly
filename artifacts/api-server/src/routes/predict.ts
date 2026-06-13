import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import os from "os";
import { db } from "@workspace/db";
import { predictionsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { callInference } from "../lib/inference-manager";

const router: IRouter = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
      cb(null, `upload_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${file.mimetype}. Allowed: jpg, png, webp, gif, bmp`));
    }
  },
});

router.post("/predict", upload.single("image"), async (req, res): Promise<void> => {
  const file = req.file;

  if (!file) {
    res.status(400).json({ success: false, error: "No image file provided. Send an 'image' field in multipart/form-data." });
    return;
  }

  req.log.info({ filename: file.originalname, size: file.size }, "Running inference");

  let imageBuffer: Buffer;
  try {
    imageBuffer = fs.readFileSync(file.path);
  } catch (readErr) {
    req.log.error({ err: readErr }, "Failed to read uploaded file");
    res.status(500).json({ success: false, error: "Failed to read uploaded file" });
    return;
  } finally {
    fs.unlink(file.path, (err) => {
      if (err) req.log.warn({ path: file.path }, "Failed to clean up temp file");
    });
  }

  try {
    const result = await callInference(imageBuffer);

    if (!result.success) {
      res.status(500).json({ success: false, error: result["error"] ?? "Inference failed" });
      return;
    }

    // Persist to DB
    try {
      await db.insert(predictionsTable).values({
        label: String(result["label"]),
        confidence: Number(result["confidence"]),
      });
    } catch (dbErr) {
      req.log.warn({ err: dbErr }, "Failed to save prediction to DB");
    }

    req.log.info(
      { label: result["label"], confidence: result["confidence"], inferenceMs: result["inferenceMs"] },
      "Inference complete",
    );

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Inference error");
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : "Unexpected inference error",
    });
  }
});

router.get("/predict/history", async (req, res): Promise<void> => {
  try {
    const rows = await db
      .select()
      .from(predictionsTable)
      .orderBy(desc(predictionsTable.createdAt))
      .limit(20);

    const history = rows.map((r) => ({
      id: r.id,
      label: r.label,
      confidence: r.confidence,
      createdAt: r.createdAt.toISOString(),
    }));

    res.json(history);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch prediction history");
    res.status(500).json({ success: false, error: "Failed to fetch history" });
  }
});

export default router;
