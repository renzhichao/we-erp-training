const CACHE_NAME = 'we-erp-v1';
const STATIC_CACHE = 'we-erp-static-v1';
const DYNAMIC_CACHE = 'we-erp-dynamic-v1';

// Static assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

// API requests to cache (GET only, no POST/PUT/DELETE)
const CACHEABLE_API_PATTERNS = [
  /^\/api\/v1\/(categories|styles|vendors|materials)\?.*/,
  /^\/api\/v1\/dashboard\/.*/,
];

// Never cache these patterns
const EXCLUDE_PATTERNS = [
  /^\/api\/v1\/auth\/.*/,
  /^\/api\/v1\/(users|roles|permissions)/,
  /\.hot-update\./,
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');

  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Service worker installed');
        return self.skipWaiting();
      }),
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');

  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              cacheName !== STATIC_CACHE &&
              cacheName !== DYNAMIC_CACHE
            ) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          }),
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim();
      }),
  );
});

// Fetch event - serve from cache with network fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome extensions and other origins
  if (!url.origin.startsWith(self.location.origin)) {
    return;
  }

  // Skip excluded patterns
  if (EXCLUDE_PATTERNS.some((pattern) => pattern.test(url.pathname))) {
    return;
  }

  event.respondWith(
    (async () => {
      // Check if this is an API request that should be cached
      const isApiRequest = url.pathname.startsWith('/api/');
      const isCacheableApi = CACHEABLE_API_PATTERNS.some((pattern) =>
        pattern.test(url.pathname + url.search),
      );

      if (isApiRequest && isCacheableApi) {
        // API requests: Network first, fallback to cache
        return handleApiRequest(request);
      } else if (isApiRequest) {
        // Non-cacheable API: Network only
        return fetch(request).catch(() => {
          // Return offline error for failed non-cacheable API calls
          return new Response(
            JSON.stringify({ error: 'Offline - 请检查网络连接' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            },
          );
        });
      } else {
        // Static assets: Cache first, fallback to network
        return handleStaticRequest(request);
      }
    })(),
  );
});

// Handle API requests with Network-First strategy
async function handleApiRequest(request: Request): Promise<Response> {
  const cache = await caches.open(DYNAMIC_CACHE);

  try {
    // Try network first
    const networkResponse = await fetch(request);

    // Cache successful responses
    if (networkResponse.ok) {
      const responseToCache = networkResponse.clone();
      await cache.put(request, responseToCache);
    }

    return networkResponse;
  } catch (error) {
    // Network failed, try cache
    const cachedResponse = await cache.match(request);

    if (cachedResponse) {
      console.log('[SW] Serving from cache (API):', request.url);
      return cachedResponse;
    }

    // No cache available, return offline error
    return new Response(
      JSON.stringify({ error: 'Offline - 数据不可用' }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
}

// Handle static requests with Cache-First strategy
async function handleStaticRequest(request: Request): Promise<Response> {
  const cache = await caches.open(STATIC_CACHE);

  // Try cache first
  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    console.log('[SW] Serving from cache (static):', request.url);
    // Update cache in background
    fetch(request).then((networkResponse) => {
      if (networkResponse.ok) {
        cache.put(request, networkResponse);
      }
    });
    return cachedResponse;
  }

  // Cache miss, fetch from network
  try {
    const networkResponse = await fetch(request);

    if (networkResponse.ok) {
      await cache.put(request, networkResponse.clone());
    }

    return networkResponse;
  } catch (error) {
    // Network failed and no cache
    return new Response('Offline - 请检查网络连接', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => caches.delete(cacheName)),
        );
      }),
    );
  }
});

// Push notification support (optional, for future enhancement)
self.addEventListener('push', (event) => {
  if (!event.data) {
    return;
  }

  const data = event.data.json();
  const options = {
    body: data.body || 'WE-ERP 新消息',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(data.title || 'WE-ERP', options));
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing window if available
      for (const client of clientList) {
        if (client.url === event.notification.data.url && 'focus' in client) {
          return client.focus();
        }
      }
      // Open new window
      if (clients.openWindow) {
        return clients.openWindow(event.notification.data.url || '/');
      }
    }),
  );
});

console.log('[SW] Service worker loaded');