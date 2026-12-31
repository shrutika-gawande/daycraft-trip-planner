const BASE_URL = 'https://agentic.tryproduck.com/api/v1';
const DEFAULT_TIMEOUT_MS = 15000;
const RETRY_DELAY_MS = 500;

const cache = new Map();

export class ProduckError extends Error {
  constructor(message, status = 502, details = null) {
    super(message);
    this.name = 'ProduckError';
    this.status = status;
    this.details = details;
  }
}

function getApiKey() {
  const key = process.env.PRODUCK_API_KEY?.trim();
  if (!key || key === 'your_produck_api_key_here') {
    throw new ProduckError(
      'Missing PRODUCK_API_KEY in .env. Add your Produck API key and restart the server.',
      500
    );
  }
  return key;
}

export function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCached(key, value, ttlMs = 10 * 60 * 1000) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function isRetryableStatus(status) {
  return status === 429 || (status >= 500 && status < 600);
}

async function requestOnce(endpoint, { method = 'GET', body } = {}) {
  const apiKey = getApiKey();
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };

  const response = await fetch(`${BASE_URL}/${endpoint.replace(/^\/+/, '')}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
  });

  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const message =
      (parsed && typeof parsed === 'object' && (parsed.error || parsed.message)) ||
      `Produck API returned HTTP ${response.status}`;
    throw new ProduckError(message, response.status, parsed);
  }

  return parsed;
}

/**
 * Call Produck REST API with one automatic retry on network or 429/5xx errors.
 */
export async function produckRequest(endpoint, options = {}) {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await requestOnce(endpoint, options);
    } catch (err) {
      lastError = err;
      const isProduckErr = err instanceof ProduckError;
      const shouldRetry =
        attempt === 1 &&
        (!isProduckErr || isRetryableStatus(err.status)) &&
        !(isProduckErr && err.status === 500 && err.message.includes('Missing PRODUCK_API_KEY'));

      if (!shouldRetry) {
        if (isProduckErr) throw err;
        throw new ProduckError(`Network error calling Produck: ${err.message}`, 502);
      }

      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
  throw lastError;
}

export async function listServices() {
  const cacheKey = 'produck:services';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await produckRequest('services');
  setCached(cacheKey, data, 30 * 60 * 1000);
  return data;
}

export async function searchRoutes({ query, provider }) {
  const cacheKey = `produck:search:${provider || 'any'}:${query}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const body = provider ? { query, provider } : { query };
  const data = await produckRequest('search', { method: 'POST', body });
  setCached(cacheKey, data, 30 * 60 * 1000);
  return data;
}

export async function getRoute(routeId) {
  const cacheKey = `produck:route:${routeId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await produckRequest(`routes/${encodeURIComponent(routeId)}`);
  setCached(cacheKey, data, 30 * 60 * 1000);
  return data;
}

export async function callRoute(payload) {
  return produckRequest('call', { method: 'POST', body: payload });
}
