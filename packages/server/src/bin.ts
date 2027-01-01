#!/usr/bin/env node

import { createServer, listenLocal } from "./server.js";
import { createEngineManager } from "./engine-manager.js";
import { RegulatorState } from "./state.js";

const PORT = parseInt(process.env.PORT ?? "3456", 10);
const log = (msg: string) => process.stderr.write(`[stillpoint] ${msg}\n`);

if (!Number.isFinite(PORT) || PORT < 1 || PORT > 65535) {
  log(`Invalid PORT: ${process.env.PORT}`);
  process.exit(1);
}

const state = new RegulatorState();
const { engine, sidecar, dispose } = await createEngineManager(state);
const app = createServer(engine, state, sidecar ? 'sidecar' : 'null');

const server = listenLocal(app, PORT, () => {
  log(`server listening on http://127.0.0.1:${PORT} [backend: ${sidecar ? 'sidecar' : 'null'}]`);
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    log(`Port ${PORT} is already in use. Set PORT= to a different port.`);
  } else {
    log(`listen error: ${err.message}`);
  }
  process.exit(1);
});

// Graceful shutdown
let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  log("shutting down...");
  const timer = setTimeout(() => {
    log("shutdown timeout — forcing exit");
    process.exit(1);
  }, 5000);
  timer.unref();
  server.close(() => {
    dispose();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
