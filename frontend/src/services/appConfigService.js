import { get } from './api.js';

let bootstrapCache = null;
let bootstrapPromise = null;
let bootstrapFetchedAt = 0;
const BOOTSTRAP_CACHE_TTL_MS = 30_000;

export async function fetchAppBootstrap(force = false) {
  if (!force && bootstrapCache && Date.now() - bootstrapFetchedAt < BOOTSTRAP_CACHE_TTL_MS) return bootstrapCache;
  if (!force && bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = get('/app-config/bootstrap')
    .then((data) => {
      if (data && typeof data === 'object') {
        bootstrapCache = data;
        bootstrapFetchedAt = Date.now();
      }
      return bootstrapCache;
    })
    .catch(() => bootstrapCache)
    .finally(() => {
      bootstrapPromise = null;
    });

  return bootstrapPromise;
}

export async function fetchSiteContent(key) {
  return await get(`/app-config/site-content/${encodeURIComponent(key)}`);
}

export async function fetchCardThemes() {
  return await get('/app-config/card-themes');
}
