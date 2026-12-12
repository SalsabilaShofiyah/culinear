// Klien BerangkatPas: POST /api/v1/recommendations/preview (header X-API-Key, server ke server).
import { fetchJson, withFallback } from '../http.js';

export function createBerangkatPasClient({ config, cache, fetchImpl, log, sleep }) {
  const c = config.berangkatpas;
  const r4 = (n) => Number(n).toFixed(4);
  return {
    async preview({ origin, destination, date, arrivalTime, mode }, reqId) {
      if (!c.key) {
        return { status: 'unavailable', data: null, error: { code: 'KUNCI_BELUM_DIISI', message: 'BERANGKATPAS_API_KEY belum diatur' } };
      }
      const key = `bp:${r4(origin.lat)},${r4(origin.lng)}>${r4(destination.lat)},${r4(destination.lng)}|${date}|${arrivalTime}|${mode}`;
      return withFallback({
        cache, key, freshMs: c.freshMs, staleMs: c.staleMs,
        call: async () => (await fetchJson('berangkatpas', `${c.url}/api/v1/recommendations/preview`, {
          method: 'POST', headers: { 'X-API-Key': c.key },
          body: { origin, destination, date, arrivalTime, mode },
          timeoutMs: c.timeoutMs, fetchImpl, log, sleep, reqId,
        })).data,
      });
    },
    async health(reqId) {
      return fetchJson('berangkatpas', `${c.url}/api/health`, { timeoutMs: 4000, retries: 0, fetchImpl, log, sleep, reqId });
    },
  };
}
