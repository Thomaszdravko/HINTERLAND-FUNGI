/* Fungi Field Notes only. Does not cache or change the tours homepage. */
"use strict";
const CACHE = "hf-fieldnotes-v18";
const app = new URL("fieldnotes.html", self.registration.scope);
const files = [
  "manifest.json",
  "50870791-3153-404C-9B4C-053D063ED2BD.png",
  "C9245AEF-FB4C-4677-8AF3-BC90F3396EDB.png",
  "9E781B61-E539-4117-AF53-450BCC5DACE0.png",
  "A79664B5-4147-40FF-A028-93EDC844C2F2.png",
  "IMG_0238.png",
  "SIX_9DEC9DD4-4378-4975-90D3-A9DCBFA380E8.png"
].map(name => new URL(name, self.registration.scope).href);
const requiredImages = new Set(["50870791-3153-404C-9B4C-053D063ED2BD.png", "C9245AEF-FB4C-4677-8AF3-BC90F3396EDB.png", "9E781B61-E539-4117-AF53-450BCC5DACE0.png"].map(name => new URL(name, self.registration.scope).href));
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
    await Promise.allSettled(files.filter(file => !requiredImages.has(file)).map(file => cache.add(new Request(file, {cache: "reload"}))));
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
      const response = await fetch(request);
      if(response.ok){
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
