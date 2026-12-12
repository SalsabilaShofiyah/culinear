// Klien StepSafe: GET /walkability dan GET /insights (header X-API-Key, server ke server).
import { fetchJson, withFallback } from '../http.js';

export function createStepSafeClient({ config, cache, fetchImpl, log, sleep }) {
  const c = config.stepsafe;
  const call = (path, { lat, lng }, reqId) => {
    if (!c.key) {
      return Promise.resolve({ status: 'unavailable', data: null, error: { code: 'KUNCI_BELUM_DIISI', message: 'STEPSAFE_API_KEY belum diatur' } });
    }
    const q = `lat=${Number(lat).toFixed(5)}&lng=${Number(lng).toFixed(5)}&radius=${c.radiusM}`;
    return withFallback({
      cache, key: `ss:${path}:${q}`, freshMs: c.freshMs, staleMs: c.staleMs,
      call: async () => (await fetchJson('stepsafe', `${c.url}/${path}?${q}`, {
        headers: { 'X-API-Key': c.key }, timeoutMs: c.timeoutMs, fetchImpl, log, sleep, reqId,
      })).data,
    });
  };
  return {
    walkability: (pt, reqId) => call('walkability', pt, reqId),
    insights: (pt, reqId) => call('insights', pt, reqId),
    async health(reqId) {
      return fetchJson('stepsafe', `${c.url}/health`, { timeoutMs: 4000, retries: 0, fetchImpl, log, sleep, reqId });
    },
  };
}
