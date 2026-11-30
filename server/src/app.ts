import Fastify from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import compress from "@fastify/compress";
import fastifyStatic from "@fastify/static";
import fs from "node:fs";
import path from "node:path";
import { clinicsRoutes } from "./routes/clinics";
import { specialtiesRoutes } from "./routes/specialties";
import { checkerRoutes } from "./routes/checker";
import { adminRoutes } from "./routes/admin";
import { cabinetRoutes } from "./routes/cabinet";
import { leadsRoutes } from "./routes/leads";
import { telegramRoutes } from "./routes/telegram";
import { cabinetAccessRoutes } from "./routes/cabinet-access";
import { loadTemplate, renderPage, robotsTxt, sitemapXml } from "./lib/seo";

const clientOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);
const publicRoot = path.join(process.cwd(), "public");
const clientDist = path.join(process.cwd(), "..", "client", "dist");

/** Hashed bundles never change; site photos and films are served from cache and refreshed in the background. */
function cacheHeaders(res: { setHeader(name: string, value: string): void }, filePath: string) {
  const file = filePath.replace(/\\/g, "/");
  if (file.includes("/assets/")) res.setHeader("cache-control", "public, max-age=31536000, immutable");
  else if (/\.(jpe?g|png|webp|avif|svg|mp4|webm|woff2?)$/i.test(file)) res.setHeader("cache-control", "public, max-age=86400, stale-while-revalidate=2592000");
  else res.setHeader("cache-control", "no-cache");
}

export async function buildApp(options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? true, trustProxy: "127.0.0.1" });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || clientOrigins.includes(origin) || process.env.NODE_ENV !== "production") {
        cb(null, true);
        return;
      }
      cb(new Error("Not allowed by CORS"), false);
    },
    credentials: true,
  });
  await app.register(cookie);
  // API answers (the clinic list is ~280 KB of JSON) and pages go out brotli/gzip-compressed. Bundles from client/dist
  // are compressed once at build time (see preCompressed below), so they are not compressed again on every request.
  await app.register(compress, { encodings: ["br", "gzip"], threshold: 1024 });

  // Media only — never register public/ at "/" with default wildcard (it swallows /assets).
  await app.register(fastifyStatic, {
    root: process.env.UPLOADS_DIR || path.join(publicRoot, "uploads"),
    prefix: "/uploads/",
    decorateReply: false,
    // Every upload gets a new unique name and is never rewritten, so browsers may keep it for a year.
    maxAge: "365d",
    immutable: true,
  });
  await app.register(fastifyStatic, {
    root: path.join(publicRoot, "clinics"),
    prefix: "/clinics/",
    wildcard: false,
    decorateReply: false,
  });

  app.get("/api/health", async () => ({ ok: true, service: "uzmedatlas-server" }));

  app.get("/robots.txt", async (_request, reply) =>
    reply.type("text/plain; charset=utf-8").header("cache-control", "public, max-age=3600").send(robotsTxt()),
  );
  app.get("/sitemap.xml", async (_request, reply) =>
    reply.type("application/xml; charset=utf-8").header("cache-control", "public, max-age=3600").send(await sitemapXml()),
  );

  await app.register(clinicsRoutes);
  await app.register(specialtiesRoutes);
  await app.register(checkerRoutes);
  await app.register(adminRoutes);
  await app.register(cabinetRoutes);
  await app.register(leadsRoutes);
  await app.register(telegramRoutes);
  await app.register(cabinetAccessRoutes);

  if (fs.existsSync(clientDist)) {
    await app.register(fastifyStatic, {
      root: clientDist,
      prefix: "/",
      wildcard: false,
      // "/" is not served as a plain file: it goes through the SEO renderer below like every other page.
      index: false,
      // The build writes .br and .gz copies next to every script, stylesheet and SVG (client/vite.config.ts).
      preCompressed: true,
      decorateReply: true,
      cacheControl: false,
      setHeaders: cacheHeaders,
    });
    app.setNotFoundHandler(async (request, reply) => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return reply.status(404).send({ error: "not_found" });
      }
      const urlPath = (request.url.split("?")[0] ?? "").replace(/\/+$/, "") || "/";
      if (urlPath.startsWith("/api") || urlPath.startsWith("/assets") || urlPath.startsWith("/uploads")) {
        return reply.status(404).send({ error: "not_found" });
      }
      if (/\.[a-zA-Z0-9]+$/.test(urlPath)) {
        return reply.status(404).send({ error: "not_found" });
      }
      // The page itself, with its title, description, social cards, JSON-LD and crawler-readable content.
      const template = await loadTemplate(path.join(clientDist, "index.html"));
      const page = await renderPage(template, urlPath);
      return reply.code(page.status).type("text/html; charset=utf-8").header("cache-control", "no-cache").send(page.html);
    });
  }

  return app;
}
