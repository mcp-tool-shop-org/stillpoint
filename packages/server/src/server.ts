import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import type { MixerEngine } from "./engine-manager.js";
import type { RegulatorState } from "./state.js";
import { apiRouter } from "./routes/api.js";
import { eventsRouter } from "./routes/events.js";

const DEFAULT_ORIGINS = [
  'http://localhost:3456',
  'http://localhost:5177',
  'http://127.0.0.1:3456',
  'http://127.0.0.1:5177',
  'tauri://localhost',
];

const LOOPBACK_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/i;
const SAFE_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

export function getAllowedOrigins(): string[] {
  const extra = process.env.STILLPOINT_CORS_ORIGINS;
  if (!extra) return DEFAULT_ORIGINS;
  const parsed = extra.split(',').map((o) => o.trim()).filter(Boolean);
  return [...DEFAULT_ORIGINS, ...parsed];
}

/** Validate that a Host header targets loopback only (blocks DNS rebinding). */
export function isAllowedHost(hostHeader: string | undefined): boolean {
  if (typeof hostHeader !== "string" || hostHeader.length === 0) {
    return false;
  }
  const match = LOOPBACK_HOST_RE.exec(hostHeader);
  if (!match) return false;
  const portStr = match[2];
  if (portStr !== undefined) {
    if (portStr.length > 1 && portStr.startsWith("0")) return false;
    const port = Number(portStr);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  }
  return true;
}

function localAuthorityGuard(req: Request, res: Response, next: NextFunction): void {
  const host = typeof req.headers.host === "string" ? req.headers.host : undefined;
  if (!isAllowedHost(host)) {
    res.status(403).json({ error: "Forbidden host" });
    return;
  }

  const allowedOrigins = new Set(getAllowedOrigins());
  const rawOrigin = req.headers.origin;
  const hasOrigin = rawOrigin !== undefined;
  const originAllowed = typeof rawOrigin === "string" && allowedOrigins.has(rawOrigin);

  if (hasOrigin && !originAllowed) {
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }

  const rawFetchSite = req.headers["sec-fetch-site"];
  if (rawFetchSite !== undefined) {
    const fetchSite = typeof rawFetchSite === "string" ? rawFetchSite.trim().toLowerCase() : "";
    if (!SAFE_FETCH_SITES.has(fetchSite) && !originAllowed) {
      res.status(403).json({ error: "Forbidden cross-site request" });
      return;
    }
  }

  next();
}

export function createServer(
  engine: MixerEngine,
  state: RegulatorState,
  backendMode: 'sidecar' | 'null' = 'null',
) {
  const app = express();

  app.use(localAuthorityGuard);
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || getAllowedOrigins().includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
  }));
  app.use(express.json({ limit: '4kb' }));

  app.get("/health", (_req, res) => {
    const current = state.current;
    res.json({
      ok: true,
      uptime: process.uptime(),
      layers: current.layers.length,
      error: current.error,
      backendMode,
    });
  });

  // /api is the current (v1) surface — versioning is a documentation concern at this stage.
  // If a /api/v2 is needed later, mount a second router here alongside this one.
  app.use("/api", apiRouter(engine, state));
  app.use("/api", eventsRouter(state));

  return app;
}

/** The mixer API has local authority and must only accept loopback traffic. */
export function listenLocal(app: ReturnType<typeof createServer>, port: number, ready: () => void) {
  return app.listen(port, "127.0.0.1", ready);
}
