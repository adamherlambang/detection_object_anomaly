/**
 * Manages the lifecycle of the persistent Python inference server.
 *
 * The Python server loads the YOLOv8 model once and stays resident,
 * eliminating the ~10–15 s cold-start penalty of spawning a new process
 * per request.
 */

import { spawn, type ChildProcess } from "child_process";
import http from "http";
import path from "path";
import { logger } from "./logger";

const INFERENCE_PORT = 5858;
const BASE_URL = `http://127.0.0.1:${INFERENCE_PORT}`;

let _proc: ChildProcess | null = null;
let _starting = false;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function scriptPath(): string {
  const cwd = process.cwd();
  const root = cwd.endsWith(path.join("artifacts", "api-server"))
    ? path.resolve(cwd, "../..")
    : cwd;
  return path.resolve(root, "artifacts/api-server/src/scripts/inference_server.py");
}

function httpRequest(
  method: "GET" | "POST",
  url: string,
  body?: string,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const opts: http.RequestOptions = {
      method,
      headers: body
        ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }
        : {},
    };
    const req = http.request(url, opts, (res) => {
      let data = "";
      res.on("data", (chunk: Buffer) => (data += chunk.toString()));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: data }));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

// ─── Health polling ──────────────────────────────────────────────────────────

async function isModelReady(): Promise<boolean> {
  try {
    const { body } = await httpRequest("GET", `${BASE_URL}/health`);
    const data = JSON.parse(body) as { ok?: boolean; modelLoaded?: boolean; modelError?: string };
    if (data.modelError) throw new Error(data.modelError);
    return !!(data.ok && data.modelLoaded);
  } catch {
    return false;
  }
}

async function waitUntilReady(timeoutMs = 180_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isModelReady()) return;
    await new Promise<void>((r) => setTimeout(r, 1_000));
  }
  throw new Error("Inference server did not become ready within 180 s");
}

// ─── Server lifecycle ────────────────────────────────────────────────────────

function spawnServer(): void {
  if (_starting) return;
  _starting = true;

  _proc = spawn("python3", [scriptPath(), String(INFERENCE_PORT)], {
    env: { ...process.env, PYTHONUNBUFFERED: "1", YOLO_AUTOINSTALL: "0" },
  });

  _proc.stdout?.on("data", (chunk: Buffer) =>
    logger.info({ src: "py-infer" }, chunk.toString().trimEnd()),
  );
  _proc.stderr?.on("data", (chunk: Buffer) =>
    logger.warn({ src: "py-infer" }, chunk.toString().trimEnd()),
  );
  _proc.on("exit", (code, signal) => {
    _starting = false;
    logger.warn({ code, signal }, "Inference server exited — restarting in 3 s");
    setTimeout(spawnServer, 3_000);
  });
  _proc.on("error", (err) => {
    _starting = false;
    logger.error({ err }, "Failed to spawn inference server");
  });
}

/** Call once at Express startup. Non-blocking — model loads in background. */
export function startInferenceServer(): void {
  spawnServer();
  logger.info({ port: INFERENCE_PORT }, "Inference server spawned — model loading in background");
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Run inference on a raw image buffer.
 * Waits up to 180 s for the model to finish loading on first call,
 * then subsequent calls return in ~50–300 ms.
 */
export async function callInference(
  imageBuffer: Buffer,
): Promise<Record<string, unknown>> {
  await waitUntilReady(180_000);

  const imageBase64 = imageBuffer.toString("base64");
  const payload = JSON.stringify({ imageBase64 });
  const { body } = await httpRequest("POST", `${BASE_URL}/inference`, payload);
  return JSON.parse(body) as Record<string, unknown>;
}
