import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin } from "vite";
import { createStore, type TarieStore } from "./store";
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
export function tarieApiPlugin(options?: { dataDir?: string }): Plugin {
  let store: TarieStore;
  return {
    name: "tarie-report-api",
    configResolved(config) {
      store = createStore(options?.dataDir ?? path.join(config.root, ".tarie-data"));
    },
    configureServer(server) {
      server.middlewares.use(createApiMiddleware(() => store));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApiMiddleware(() => store));
    },
  };
}

function createApiMiddleware(getStore: () => TarieStore): Connect.NextHandleFunction {
  return async (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    if (!req.url || !req.url.startsWith("/api/")) {
      next();
      return;
    }

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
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
        result = handleVoiceIntake(await readJsonBody(req), store);
      } else if (route === "POST /api/citizens/sync") {
        result = handleCitizenSync(await readJsonBody(req), store);
      } else if (route === "POST /api/reports/sync") {
        result = handleReportSync(await readJsonBody(req), store);
      } else if (route === "GET /api/reports") {
        result = handleListReports(url.searchParams.get("phone"), store);
      } else if (route === "GET /api/zones") {
        result = handleZoneSummary(store);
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
