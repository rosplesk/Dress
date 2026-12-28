#!/usr/bin/env node
/**
 * After `vite build`, write a service worker that precaches the page shell
 * and every file of the static build. Dev does not register it.
 */
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(process.cwd(), ".vercel/output/static");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const assets = walk(root)
  .map((path) => `/${relative(root, path).split("\\").join("/")}`)
  .filter((path) => path !== "/sw.js")
  .sort();

const source = `const CACHE = "manege-v3";
const SHELL = "/";
const ASSETS = ${JSON.stringify(assets, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS);
      const shell = await fetch(SHELL, { cache: "reload" });
      if (!shell.ok) throw new Error("shell " + shell.status);
      await cache.put(SHELL, shell);
      const pages = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
      await Promise.all(
        pages.map(async (client) => {
          try {
            const res = await fetch(client.url, { cache: "reload" });
            if (res.ok) await cache.put(client.url, res.clone());
          } catch {
            /* the shell above still covers a later offline open */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            const cache = await caches.open(CACHE);
            await cache.put(request, fresh.clone());
            if (url.pathname === "/" && url.search === "") await cache.put(SHELL, fresh.clone());
          }
          return fresh;
        } catch {
          const exact = await caches.match(request);
          if (exact) return exact;
          const cached = await caches.match(SHELL);
          if (cached) return cached;
          return new Response("Нет сети, и эта страница ещё не сохранена. Откройте её один раз, когда сеть есть.", {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const fresh = await fetch(request);
      if (fresh.ok) {
        const cache = await caches.open(CACHE);
        cache.put(request, fresh.clone()).catch(() => {});
      }
      return fresh;
    })(),
  );
});
`;

writeFileSync(join(root, "sw.js"), source);
console.log(`[sw] precache ${assets.length} files → .vercel/output/static/sw.js`);
