const CACHE = "aramseged-v7";
const ROOT = new URL("./", self.location);
const FILES = [
  "./",
  "index.html",
  "css/app.css",
  "js/app.js",
  "js/logic.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "fonts/atkinson-latin-400.woff2",
  "fonts/atkinson-latin-700.woff2",
  "fonts/atkinson-latinext-400.woff2",
  "fonts/atkinson-latinext-700.woff2",
].map((path) => new URL(path, ROOT).href);

const SHELL = new Set(["", "index.html", "css/app.css", "js/app.js", "js/logic.js", "sw.js"]);

function relativePath(url) {
  const base = ROOT.pathname;
  let path = url.pathname;
  if (path.startsWith(base)) path = path.slice(base.length);
  else if (base.endsWith("/") && path === base.slice(0, -1)) path = "";
  return path.replace(/^\/+/, "");
}

function isShell(url) {
  return SHELL.has(relativePath(url));
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    return cache.match(new URL("index.html", ROOT).href);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(ROOT.pathname) && url.href !== ROOT.href.replace(/\/$/, "")) return;
  if (isShell(url) || request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(new URL("index.html", ROOT).href));
    })
  );
});
