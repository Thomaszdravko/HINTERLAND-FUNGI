/* Fungi Field Notes only. Does not cache or change the tours homepage. */
"use strict";
const CACHE = "hf-fieldnotes-v17";
const app = new URL("fieldnotes.html", self.registration.scope);
const files = [
  "manifest.json",
  "6E1E0FD0-3A21-4CF4-9520-09CA8DA242D8.jpeg",
  "0027015A-CFA3-4237-AD58-B7418E9B049E.jpeg",
  "A79664B5-4147-40FF-A028-93EDC844C2F2.png",
  "IMG_0238.png",
  "SIX_9DEC9DD4-4378-4975-90D3-A9DCBFA380E8.png"
].map(name => new URL(name, self.registration.scope).href);
const appPaths = new Set([app.pathname, app.pathname.replace(/\.html$/, ""), app.pathname.replace(/\.html$/, "/")]);
const allowedAssets = new Set(files.map(file => new URL(file).pathname));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(app.href, {cache: "reload"}));
    await Promise.allSettled(files.map(file => cache.add(new Request(file, {cache: "reload"}))));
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
