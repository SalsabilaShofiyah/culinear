// fetch dengan batas waktu, klasifikasi galat, dan satu kali ulang untuk gangguan singkat.
export class UpstreamError extends Error {
  constructor(source, kind, status, message) {
    super(message);
    this.source = source;
    this.kind = kind; // timeout | network | auth | rate_limit | bad_request | not_found | server
    this.status = status;
  }
}

function kindFromStatus(s) {
  if (s === 401 || s === 403) return 'auth';
  if (s === 404) return 'not_found';
  if (s === 429) return 'rate_limit';
  if (s >= 400 && s < 500) return 'bad_request';
  return 'server';
}

const sleepReal = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Ulangi hanya untuk 429/5xx dan galat jaringan yang cepat. Timeout TIDAK diulang
 * (mengulang timeout 8 detik membuat pengguna menunggu 16 detik).
 */
export async function fetchJson(source, url, opts = {}) {
  const { method = 'GET', headers = {}, body, timeoutMs = 6000, retries = 1,
    fetchImpl = fetch, sleep = sleepReal, log = () => {}, reqId } = opts;
  let attempt = 0;
  for (;;) {
    const t0 = Date.now();
    try {
      const res = await fetchImpl(url, {
        method,
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      let data = null;
      try { data = await res.json(); } catch { /* badan bukan JSON */ }
      log({ reqId, source, method, url, status: res.status, ms: Date.now() - t0, attempt });
      if (res.ok) return { data, status: res.status };
      const kind = kindFromStatus(res.status);
      const msg = data?.error?.message || data?.message || (typeof data?.error === 'string' ? data.error : `HTTP ${res.status}`);
      if ((kind === 'rate_limit' || (kind === 'server')) && attempt < retries) {
        attempt++;
        await sleep(400 * attempt + Math.floor(Math.random() * 200));
        continue;
      }
      throw new UpstreamError(source, kind, res.status, msg);
    } catch (err) {
      if (err instanceof UpstreamError) throw err;
      const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      log({ reqId, source, method, url, status: 0, ms: Date.now() - t0, attempt, error: timeout ? 'timeout' : 'network' });
      if (!timeout && attempt < retries) {
        attempt++;
        await sleep(400 * attempt + Math.floor(Math.random() * 200));
        continue;
      }
      throw new UpstreamError(source, timeout ? 'timeout' : 'network', 0, timeout ? `Batas waktu ${timeoutMs} ms habis` : 'Tidak dapat terhubung');
    }
  }
}

/**
 * Membungkus satu panggilan mitra dengan cache + fallback. Tidak pernah melempar galat.
 * status: ok (baru dari mitra) | cache (cache segar) | stale (mitra gangguan, cache lama) | unavailable
 */
export async function withFallback({ cache, key, freshMs, staleMs, call }) {
  const fresh = cache.get(key, freshMs);
  if (fresh !== undefined) return { status: 'cache', data: fresh, umur_detik: Math.round(cache.ageMs(key) / 1000) };
  try {
    const data = await call();
    cache.set(key, data);
    return { status: 'ok', data };
  } catch (err) {
    const stale = cache.get(key, staleMs);
    const error = { code: String(err.kind || 'unknown').toUpperCase(), upstream_status: err.status || undefined, message: err.message };
    if (stale !== undefined) return { status: 'stale', data: stale, umur_detik: Math.round(cache.ageMs(key) / 1000), error };
    return { status: 'unavailable', data: null, error };
  }
}
