import app from "./app";
import { logger } from "./lib/logger";
import { startInferenceServer } from "./lib/inference-manager";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Start the persistent Python inference server in the background.
// Model loads asynchronously — first inference request will wait up to 180 s.
startInferenceServer();

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
