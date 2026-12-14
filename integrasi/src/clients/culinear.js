// Klien untuk layanan CuliNear sendiri (katalog dan verifikasi login).
import { fetchJson, withFallback, UpstreamError } from '../http.js';

export function createCulinearClient({ config, cache, fetchImpl, log, sleep }) {
  const base = config.culinearUrl;
  const k = config.katalog;
  return {
    /** Detail satu tempat. 404 dilempar apa adanya agar bisa dijawab 404 ke klien. */
    async getTempat(id, reqId) {
      const r = await withFallback({
        cache, key: `katalog:${id}`, freshMs: k.freshMs, staleMs: k.staleMs,
        call: async () => (await fetchJson('culinear', `${base}/tempat/${encodeURIComponent(id)}`,
          { timeoutMs: k.timeoutMs, fetchImpl, log, sleep, reqId })).data,
      });
      return r;
    },
    /** Memeriksa token JWT pengguna ke account-service (PocketBase auth-refresh). */
    async verifikasiToken(token, reqId) {
      try {
        await fetchJson('culinear-auth', `${base}/auth/auth-refresh`,
          { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: {}, timeoutMs: k.timeoutMs, retries: 0, fetchImpl, log, sleep, reqId });
        return { valid: true };
      } catch (e) {
        if (e instanceof UpstreamError && (e.kind === 'auth' || e.kind === 'bad_request')) return { valid: false };
        return { valid: false, unreachable: true };
      }
    },
  };
}
