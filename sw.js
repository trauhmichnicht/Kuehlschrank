/* Service Worker: speichert die Dateien der App auf dem Handy,
   damit sie auch ohne Internet startet.

   Strategie "erst Internet, dann Speicher" (wie bei App1):
   - Mit Internet wird immer die aktuelle Version vom Server geholt (und gespeichert).
   - Ohne Internet (oder wenn der Server länger als 4 Sekunden braucht)
     wird die zuletzt gespeicherte Version benutzt.

   Anfragen an die Produktdatenbank (openfoodfacts.org) laufen NICHT über den
   Speicher: Produktdaten sollen immer frisch aus dem Internet kommen. */

// Nach jeder Änderung an den App-Dateien hochzählen, damit installierte Apps die neue Version laden
const CACHE_NAME = "kuehlschrank-cache-v3";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css?v=2",
  "./data.js?v=1",
  "./app.js?v=3",
  "./site.webmanifest",
  "./icon.svg",
  "./apple-touch-icon.png",
  "./icon-512.png",
  // Barcode-Scanner (wird erst beim ersten Scannen benutzt, aber schon jetzt
  // gespeichert, damit das Scannen auch ohne Internet funktioniert)
  "./barcode-detector.js?v=3",
  "./zxing_reader.wasm",
  "./zxing-library.min.js?v=1"
];
const NETWORK_TIMEOUT_MS = 4000;

// Beim Installieren: alle App-Dateien frisch vom Server holen und speichern.
// cache: "reload" verhindert, dass dabei eine alte Kopie aus dem Browser-Speicher genommen wird.
// Jede Datei wird einzeln gespeichert: Fehlt eine (z. B. weil sie nicht mit
// hochgeladen wurde), werden die anderen trotzdem gespeichert.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(APP_FILES.map((url) => cache.add(new Request(url, { cache: "reload" }))))
    )
  );
  self.skipWaiting();
});

// Beim Aktivieren: Speicher älterer Versionen löschen und sofort die Kontrolle übernehmen
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Anfragen an fremde Server (Produktdatenbank) nicht anfassen
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(event.request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);

  // Aktuelle Version vom Server holen. cache: "no-cache" fragt beim Server nach,
  // ob sich die Datei geändert hat, statt blind eine alte Browser-Kopie zu nehmen.
  const network = fetch(request.url, { cache: "no-cache", credentials: "same-origin" }).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  network.catch(() => {});   // verhindert eine Fehlermeldung, falls die Antwort später ins Leere läuft

  try {
    // Wer zuerst fertig ist: Server-Antwort oder 4-Sekunden-Wecker
    return await Promise.race([
      network,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), NETWORK_TIMEOUT_MS))
    ]);
  } catch (error) {
    // Kein Internet oder zu langsam: gespeicherte Version suchen.
    // Bei Seitenaufrufen den "?…"-Zusatz ignorieren und notfalls die Startseite nehmen.
    const isPage = request.mode === "navigate";
    const cached = (await cache.match(request, { ignoreSearch: isPage })) || (isPage && (await cache.match("./")));
    if (cached) return cached;
    // Nichts gespeichert: doch noch auf den Server warten
    return network;
  }
}
