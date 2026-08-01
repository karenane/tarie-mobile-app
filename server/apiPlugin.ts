import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv, type Connect, type Plugin } from "vite";
import { createFileStore, type TarieStore } from "./store";
import { checkSupabaseStore, createSupabaseStore } from "./supabaseStore";
import { handleVoiceIntake, type JsonResult } from "./voiceIntakeHandler";
import {
  handleCitizenSync,
  handleListReports,
  handleReportSync,
  handleZoneSummary,
} from "./syncHandlers";

// Mounts the Tarié reporting API on the Vite dev and preview servers. The
// handlers are plain functions, so the same routes can be lifted onto any
// production host (Node server, edge function) without changes.
//
// Storage: Supabase when SUPABASE_URL and a key are set in .env (see
// supabase/schema.sql), otherwise the local file store in .tarie-data/.
// Voice auth: when VOICE_INTAKE_TOKEN is set, POST /api/reports/voice-intake
// requires the same value in the x-voice-intake-token header.
export function tarieApiPlugin(options?: { dataDir?: string }): Plugin {
  let store: TarieStore;
  let voiceIntakeToken = "";
  return {
    name: "tarie-report-api",
    async configResolved(config) {
      const env = { ...loadEnv(config.mode, config.root, ""), ...process.env } as Record<
        string,
        string | undefined
      >;
      voiceIntakeToken = env.VOICE_INTAKE_TOKEN ?? "";

      const supabaseUrl = env.SUPABASE_URL;
      const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY;
      const fileStore = () => createFileStore(options?.dataDir ?? path.join(config.root, ".tarie-data"));

      if (supabaseUrl && supabaseKey) {
        const supabaseConfig = { url: supabaseUrl, key: supabaseKey };
        const health = await checkSupabaseStore(supabaseConfig);
        if (health.ok) {
          store = createSupabaseStore(supabaseConfig);
          const keyKind = env.SUPABASE_SERVICE_ROLE_KEY ? "service_role" : "anon";
          config.logger.info(`[tarie-api] Using the Supabase store at ${supabaseUrl} (${keyKind} key).`);
        } else {
          store = fileStore();
          config.logger.warn(
            `[tarie-api] Supabase is configured but not ready (${health.error}). ` +
              "Falling back to the local file store. Run supabase/schema.sql in the Supabase SQL editor, then restart the dev server.",
          );
        }
      } else {
        store = fileStore();
        config.logger.info("[tarie-api] Using the local file store (.tarie-data/db.json). Set SUPABASE_URL and SUPABASE_ANON_KEY in .env to use Supabase.");
      }
    },
    configureServer(server) {
      server.middlewares.use(createApiMiddleware(() => store, () => voiceIntakeToken));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApiMiddleware(() => store, () => voiceIntakeToken));
    },
  };
}

function createApiMiddleware(
  getStore: () => TarieStore,
  getVoiceIntakeToken: () => string,
): Connect.NextHandleFunction {
  return async (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    if (!req.url || !req.url.startsWith("/api/")) {
      next();
      return;
    }

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-voice-intake-token");
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const url = new URL(req.url, "http://localhost");
    const route = `${req.method} ${url.pathname}`;
    const store = getStore();

    try {
      let result: JsonResult;
      if (route === "POST /api/reports/voice-intake") {
        const expectedToken = getVoiceIntakeToken();
        if (expectedToken && req.headers["x-voice-intake-token"] !== expectedToken) {
          result = { status: 401, body: { error: "Missing or invalid x-voice-intake-token header." } };
        } else {
          result = await handleVoiceIntake(await readJsonBody(req), store);
        }
      } else if (route === "POST /api/citizens/sync") {
        result = await handleCitizenSync(await readJsonBody(req), store);
      } else if (route === "POST /api/reports/sync") {
        result = await handleReportSync(await readJsonBody(req), store);
      } else if (route === "GET /api/reports") {
        result = await handleListReports(url.searchParams.get("phone"), store);
      } else if (route === "GET /api/zones") {
        result = await handleZoneSummary(store);
      } else if (route === "GET /api/zones/") {
        // Parse state and lga from query params for individual zone lookup
        const state = url.searchParams.get("state");
        const lga = url.searchParams.get("lga");
        if (state && lga) {
          result = await handleZoneLookup(state, lga, store);
        } else {
          result = { status: 400, body: { error: "state and lga query parameters required." } };
        }
      } else {
        result = { status: 404, body: { error: `No API route for ${route}.` } };
      }
      sendJson(res, result);
    } catch (error) {
      sendJson(res, {
        status: 400,
        body: { error: error instanceof Error ? error.message : "Bad request." },
      });
    }
  };
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) {
    throw new Error("Request body must be JSON.");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

function sendJson(res: ServerResponse, result: JsonResult) {
  res.statusCode = result.status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(result.body));
}
