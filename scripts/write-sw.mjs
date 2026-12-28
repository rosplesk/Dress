#!/usr/bin/env node
/**
 * iOS Safari drops the navigation if a service worker finishes installing
 * or answers the document request itself. The published site then never
 * opens. This worker only replaces that broken one and unregisters.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".vercel/output/static");

const source = `self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
    })(),
  );
});
`;

writeFileSync(join(root, "sw.js"), source);
console.log("[sw] unregister-only worker → .vercel/output/static/sw.js");
