/* Fungi Field Notes only. Does not cache or change the tours homepage. */
"use strict";
const CACHE = "hf-fieldnotes-v27";
const app = new URL("fieldnotes.html", self.registration.scope);
const files = [
  "manifest.json",
  "50870791-3153-404C-9B4C-053D063ED2BD.png",
  "C9245AEF-FB4C-4677-8AF3-BC90F3396EDB.png",
  "5CD90CC0-62F8-4993-A6EA-F317E8450554.png",
  "5C4AB994-E22C-4FA6-9D3B-13359ACD645D.png",
  "IMG_0238.png",
  "fieldnotes-icon-textured-192.png"
].map(name => new URL(name, self.registration.scope).href);
const homeBadge = new URL("5CD90CC0-62F8-4993-A6EA-F317E8450554.png", self.registration.scope).href;
const isPng = response => response.ok && (response.headers.get("Content-Type") || "").toLowerCase().startsWith("image/png");
const requiredImages = new Set(["50870791-3153-404C-9B4C-053D063ED2BD.png", "C9245AEF-FB4C-4677-8AF3-BC90F3396EDB.png"].map(name => new URL(name, self.registration.scope).href));
const appPaths = new Set([app.pathname, app.pathname.replace(/\.html$/, ""), app.pathname.replace(/\.html$/, "/")]);
const allowedAssets = new Set(files.map(file => new URL(file).pathname));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(app.href, {cache: "reload"}));
    const required = files.filter(file => requiredImages.has(file));
    await Promise.all(required.map(async file => {
      const response = await fetch(new Request(file, {cache: "reload"}));
      if (!response.ok || !(response.headers.get("Content-Type") || "").toLowerCase().startsWith("image/png")) {
        throw new Error("Missing Field Notes image: " + new URL(file).pathname);
      }
      await cache.put(file, response);
    }));
    await Promise.allSettled(files.filter(file => !requiredImages.has(file)).map(async file => {
      const request = new Request(file, {cache: "reload"});
      if (file !== homeBadge) return cache.add(request);
      const response = await fetch(request);
      if (isPng(response)) await cache.put(file, response);
    }));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for(const name of await caches.keys()){
      if(name.startsWith("hf-fieldnotes-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if(request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation = request.mode === "navigate" && appPaths.has(url.pathname);
  if(!navigation && !allowedAssets.has(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = navigation ? app.href : url.origin + url.pathname;
    try {
      const response = navigation ? await fetch(request, {cache: "no-cache"}) : await fetch(request);
      if(response.ok && (key !== homeBadge || isPng(response))){
        try { await cache.put(key, response.clone()); } catch {}
        return response;
      }
      return await cache.match(key) || response;
    } catch {
      return await cache.match(key) || new Response("Fungi Field Notes could not load. Connect to the internet and reopen the app.", {
        status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}
      });
    }
  })());
});
