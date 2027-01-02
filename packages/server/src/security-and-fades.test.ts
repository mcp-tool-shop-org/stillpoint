import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer as createHttpServer, request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { RegulatorState } from "./state.ts";
import { createServer, getAllowedOrigins, isAllowedHost } from "./server.ts";
import { MAX_FADE_MS } from "./routes/api.ts";

interface RecordedEngine {
  play: (source: unknown, opts: unknown) => Promise<string>;
  stop: (pbId: string) => Promise<void>;
  set_volume: (pbId: string, vol: number) => Promise<void>;
  get_devices: () => Promise<unknown[]>;
  dispose: () => void;
  handlePlaybackEnded: (pbId: string, reason: unknown) => void;
  volumeCalls: Array<{ pbId: string; vol: number }>;
  stopCalls: string[];
}

let pbCounter = 0;

function makeRecordedEngine(): RecordedEngine {
  const volumeCalls: Array<{ pbId: string; vol: number }> = [];
  const stopCalls: string[] = [];
  return {
    volumeCalls,
    stopCalls,
    play: async (_source: unknown, _opts: unknown) => `sec-pb-${pbCounter++}`,
    stop: async (pbId: string) => {
      stopCalls.push(pbId);
    },
    set_volume: async (pbId: string, vol: number) => {
      volumeCalls.push({ pbId, vol });
    },
    get_devices: async () => [],
    dispose: () => {},
    handlePlaybackEnded: (_pbId: string, _reason: unknown) => {},
  };
}

function startTestServer(
  engine: RecordedEngine,
  state: RegulatorState,
): Promise<{ port: number; url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const app = createServer(engine as never, state);
    const http = createHttpServer(app);
    http.listen(0, "127.0.0.1", () => {
      const port = (http.address() as AddressInfo).port;
      resolve({
        port,
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((res, rej) => http.close((err) => (err ? rej(err) : res()))),
      });
    });
    http.on("error", reject);
  });
}

function rawHttpRequest(options: {
  port: number;
  method?: string;
  path: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: unknown }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port: options.port,
        method: options.method ?? "GET",
        path: options.path,
        headers: options.headers,
      },
      (res) => {
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          let parsed: unknown = raw;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            // keep raw text
          }
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: parsed,
          });
        });
      },
    );
    req.on("error", reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// b8245324: Host, Origin, and Sec-Fetch-Site local-authority enforcement
// ---------------------------------------------------------------------------
describe("isAllowedHost — loopback Host header validation (b8245324)", () => {
  it("accepts loopback hosts with or without valid ports", () => {
    assert.strictEqual(isAllowedHost("localhost"), true);
    assert.strictEqual(isAllowedHost("LOCALHOST:3456"), true);
    assert.strictEqual(isAllowedHost("127.0.0.1"), true);
    assert.strictEqual(isAllowedHost("127.0.0.1:3456"), true);
    assert.strictEqual(isAllowedHost("[::1]"), true);
    assert.strictEqual(isAllowedHost("[::1]:65535"), true);
  });

  it("rejects DNS-rebound, malformed, missing, and out-of-range Host headers", () => {
    assert.strictEqual(isAllowedHost(undefined), false);
    assert.strictEqual(isAllowedHost(""), false);
    assert.strictEqual(isAllowedHost("evil.example.com"), false);
    assert.strictEqual(isAllowedHost("evil.example.com:3456"), false);
    assert.strictEqual(isAllowedHost("127.0.0.1.evil.com:3456"), false);
    assert.strictEqual(isAllowedHost("localhost.evil.com:3456"), false);
    assert.strictEqual(isAllowedHost("localhost@evil.com"), false);
    assert.strictEqual(isAllowedHost("127.0.0.1:0"), false);
    assert.strictEqual(isAllowedHost("127.0.0.1:003456"), false);
    assert.strictEqual(isAllowedHost("127.0.0.1:70000"), false);
    assert.strictEqual(isAllowedHost("127.0.0.1:abc"), false);
    assert.strictEqual(isAllowedHost("localhost:3456 "), false);
  });
});

describe("createServer local-authority guard — cross-site & DNS rebinding (b8245324)", () => {
  let port: number;
  let close: () => Promise<void>;
  let state: RegulatorState;
  let engine: RecordedEngine;

  before(async () => {
    state = new RegulatorState();
    engine = makeRecordedEngine();
    ({ port, close } = await startTestServer(engine, state));
  });

  after(async () => {
    await close();
  });

  it("rejects DNS-rebound Host headers on GET /api/state, GET /health, and POST /api/stop-all", async () => {
    state.addLayer("heavy-rain", "pb-rebind-guard", 0.6);

    const stateRes = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: { Host: "attacker.example.com:3456" },
    });
    assert.strictEqual(stateRes.status, 403);
    assert.match(String((stateRes.body as Record<string, unknown>).error), /host/i);

    const healthRes = await rawHttpRequest({
      port,
      method: "GET",
      path: "/health",
      headers: { Host: "rebind.evil.test:3456" },
    });
    assert.strictEqual(healthRes.status, 403);

    const stopRes = await rawHttpRequest({
      port,
      method: "POST",
      path: "/api/stop-all",
      headers: {
        Host: "attacker.example.com:3456",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.strictEqual(stopRes.status, 403);
    assert.strictEqual(state.current.layers.length, 1, "active layer must not be cleared by DNS-rebound request");
    state.clearAllLayers();
  });

  it("rejects untrusted Origin headers (including null) without mutating state", async () => {
    state.addLayer("ocean", "pb-origin-guard", 0.5);

    const crossOriginPost = await rawHttpRequest({
      port,
      method: "POST",
      path: "/api/stop-all",
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: "https://evil.example.com",
        "Sec-Fetch-Site": "cross-site",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.strictEqual(crossOriginPost.status, 403);
    assert.match(String((crossOriginPost.body as Record<string, unknown>).error), /origin/i);
    assert.strictEqual(state.current.layers.length, 1, "active layer must survive cross-origin POST");

    const nullOriginGet = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: "null",
      },
    });
    assert.strictEqual(nullOriginGet.status, 403);

    state.clearAllLayers();
  });

  it("rejects Sec-Fetch-Site: cross-site requests when Origin is absent", async () => {
    state.addLayer("brook", "pb-fetch-site-guard", 0.4);

    const getRes = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: {
        Host: `127.0.0.1:${port}`,
        "Sec-Fetch-Site": "cross-site",
      },
    });
    assert.strictEqual(getRes.status, 403);
    assert.match(String((getRes.body as Record<string, unknown>).error), /cross-site/i);

    const postRes = await rawHttpRequest({
      port,
      method: "POST",
      path: "/api/stop-all",
      headers: {
        Host: `127.0.0.1:${port}`,
        "Sec-Fetch-Site": "cross-site",
      },
    });
    assert.strictEqual(postRes.status, 403);
    assert.strictEqual(state.current.layers.length, 1, "active layer must survive Sec-Fetch-Site: cross-site");

    state.clearAllLayers();
  });

  it("allows loopback same-origin, allowlisted Origin, Tauri WebView, and custom STILLPOINT_CORS_ORIGINS", async () => {
    const localNoHeaders = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: { Host: `127.0.0.1:${port}` },
    });
    assert.strictEqual(localNoHeaders.status, 200);

    const viteOrigin = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: {
        Host: `localhost:${port}`,
        Origin: "http://localhost:5177",
        "Sec-Fetch-Site": "same-site",
      },
    });
    assert.strictEqual(viteOrigin.status, 200);
    assert.strictEqual(viteOrigin.headers["access-control-allow-origin"], "http://localhost:5177");

    const tauriOrigin = await rawHttpRequest({
      port,
      method: "GET",
      path: "/api/state",
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: "tauri://localhost",
        "Sec-Fetch-Site": "cross-site",
      },
    });
    assert.strictEqual(tauriOrigin.status, 200);
    assert.strictEqual(tauriOrigin.headers["access-control-allow-origin"], "tauri://localhost");

    const prevExtra = process.env.STILLPOINT_CORS_ORIGINS;
    process.env.STILLPOINT_CORS_ORIGINS = "http://localhost:9001";
    try {
      assert.ok(getAllowedOrigins().includes("http://localhost:9001"));
      const customRes = await rawHttpRequest({
        port,
        method: "GET",
        path: "/api/state",
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: "http://localhost:9001",
          "Sec-Fetch-Site": "cross-site",
        },
      });
      assert.strictEqual(customRes.status, 200);
    } finally {
      if (prevExtra === undefined) delete process.env.STILLPOINT_CORS_ORIGINS;
      else process.env.STILLPOINT_CORS_ORIGINS = prevExtra;
    }
  });
});

// ---------------------------------------------------------------------------
// 44dc44df: Bounded fadeMs validation & fade timer cleanup
// ---------------------------------------------------------------------------
describe("fadeMs bounds and fade timer lifecycle (44dc44df)", () => {
  let url: string;
  let close: () => Promise<void>;
  let state: RegulatorState;
  let engine: RecordedEngine;

  before(async () => {
    state = new RegulatorState();
    engine = makeRecordedEngine();
    ({ url, close } = await startTestServer(engine, state));
  });

  after(async () => {
    await fetch(`${url}/api/stop-all`, { method: "POST" }).catch(() => {});
    await close();
  });

  it("POST /api/layers/add rejects unbounded, negative, or non-numeric fadeMs with 400", async () => {
    const invalidFadeValues: unknown[] = [MAX_FADE_MS + 1, 1e12, -1, -500, "500", null, true];
    for (const fadeMs of invalidFadeValues) {
      const res = await fetch(`${url}/api/layers/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soundId: "heavy-rain", volume: 0.5, fadeMs }),
      });
      assert.strictEqual(res.status, 400, `Expected 400 for add fadeMs=${String(fadeMs)}`);
      const body = (await res.json()) as Record<string, unknown>;
      assert.match(String(body.error), /fadeMs/i);
    }
    assert.strictEqual(state.current.layers.length, 0);
  });

  it("POST /api/layers/remove rejects unbounded, negative, or non-numeric fadeMs with 400", async () => {
    state.addLayer("heavy-rain", "pb-fade-remove-invalid", 0.5);
    const invalidFadeValues: unknown[] = [MAX_FADE_MS + 1, 1e12, -10, "200", null];
    for (const fadeMs of invalidFadeValues) {
      const res = await fetch(`${url}/api/layers/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbackId: "pb-fade-remove-invalid", fadeMs }),
      });
      assert.strictEqual(res.status, 400, `Expected 400 for remove fadeMs=${String(fadeMs)}`);
    }
    assert.strictEqual(state.current.layers.length, 1, "layer must remain tracked after 400");
    state.clearAllLayers();
  });

  it("POST /api/stop-all immediately cancels active fade-in and fade-out timers", async () => {
    engine.volumeCalls.length = 0;
    engine.stopCalls.length = 0;

    // Start a long (but valid) 5s fade-in
    const addRes = await fetch(`${url}/api/layers/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundId: "heavy-rain", volume: 0.7, fadeMs: 5000 }),
    });
    assert.strictEqual(addRes.status, 200);
    const { playbackId } = (await addRes.json()) as { playbackId: string };

    // Also start a 5s fade-out on a second layer
    const addRes2 = await fetch(`${url}/api/layers/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundId: "ocean", volume: 0.6 }),
    });
    const { playbackId: pb2 } = (await addRes2.json()) as { playbackId: string };
    const rmRes = await fetch(`${url}/api/layers/remove`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playbackId: pb2, fadeMs: 5000 }),
    });
    assert.strictEqual(rmRes.status, 200);

    await delay(70);
    // Stop all layers — must cancel both active fade timers
    const stopRes = await fetch(`${url}/api/stop-all`, { method: "POST" });
    assert.strictEqual(stopRes.status, 200);
    assert.strictEqual(state.current.layers.length, 0);

    const volCountAfterStop = engine.volumeCalls.length;
    const stopCountAfterStop = engine.stopCalls.length;
    await delay(180);

    assert.strictEqual(
      engine.volumeCalls.length,
      volCountAfterStop,
      `no leaked fade-in/fade-out set_volume calls for ${playbackId}/${pb2} after stop-all`,
    );
    assert.strictEqual(
      engine.stopCalls.length,
      stopCountAfterStop,
      "no leaked fade-out stop calls after stop-all",
    );
  });

  it("repeated POST /api/layers/remove calls replace the prior fade timer instead of stacking", async () => {
    engine.volumeCalls.length = 0;
    engine.stopCalls.length = 0;

    const addRes = await fetch(`${url}/api/layers/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundId: "brook", volume: 0.8 }),
    });
    assert.strictEqual(addRes.status, 200);
    const { playbackId } = (await addRes.json()) as { playbackId: string };

    // Issue 5 rapid fade-out requests for the same layer
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`${url}/api/layers/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbackId, fadeMs: 120 }),
      });
      assert.strictEqual(res.status, 200);
    }

    // Wait for the single active 120ms fade-out (2-3 steps at 50ms) to finish
    await delay(260);

    assert.strictEqual(
      engine.stopCalls.filter((id) => id === playbackId).length,
      1,
      "engine.stop should be called exactly once for the layer",
    );
    const volCallsForLayer = engine.volumeCalls.filter((c) => c.pbId === playbackId);
    assert.ok(
      volCallsForLayer.length <= 4,
      `expected bounded set_volume calls from 1 non-stacked timer, got ${volCallsForLayer.length}`,
    );
    assert.strictEqual(state.current.layers.length, 0);
  });

  it("POST /api/layers/volume cancels an in-progress fade-in so explicit volume sticks", async () => {
    engine.volumeCalls.length = 0;

    const addRes = await fetch(`${url}/api/layers/add`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundId: "white-noise", volume: 0.8, fadeMs: 3000 }),
    });
    assert.strictEqual(addRes.status, 200);
    const { playbackId } = (await addRes.json()) as { playbackId: string };

    const volRes = await fetch(`${url}/api/layers/volume`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playbackId, level: 0.25 }),
    });
    assert.strictEqual(volRes.status, 200);

    const countAfterManualSet = engine.volumeCalls.length;
    await delay(160);
    assert.strictEqual(
      engine.volumeCalls.length,
      countAfterManualSet,
      "fade-in timer must be cancelled once explicit volume is set",
    );

    await fetch(`${url}/api/stop-all`, { method: "POST" });
  });
});
