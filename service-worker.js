const CACHE_NAME = "frasa-survey-v1";

const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
];

/*
 * Install the service worker and save the main application
 * files so the survey app can open without internet.
 */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

/*
 * Delete previous Frasa caches whenever the cache version
 * changes.
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (cacheName) =>
                cacheName !== CACHE_NAME,
            )
            .map((cacheName) =>
              caches.delete(cacheName),
            ),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/*
 * Serve the saved index page when the user opens or refreshes
 * the application without an internet connection.
 */
self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const requestUrl = new URL(request.url);

  /*
   * Ignore files belonging to other websites.
   */
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  /*
   * Page-navigation requests use the network first. When the
   * network is unavailable, the cached app page is returned.
   */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const responseCopy = response.clone();

          caches
            .open(CACHE_NAME)
            .then((cache) =>
              cache.put(
                "./index.html",
                responseCopy,
              ),
            );

          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(
              "./index.html",
            )) ||
            (await caches.match("./"))
          );
        }),
    );

    return;
  }

  /*
   * Application files use the saved copy first for speed.
   * A fresh copy is requested in the background and stored for
   * the next visit.
   */
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const networkResponse = fetch(request)
        .then((response) => {
          if (
            response &&
            response.status === 200 &&
            response.type === "basic"
          ) {
            const responseCopy =
              response.clone();

            caches
              .open(CACHE_NAME)
              .then((cache) =>
                cache.put(
                  request,
                  responseCopy,
                ),
              );
          }

          return response;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkResponse;
    }),
  );
});
