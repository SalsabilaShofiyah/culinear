import { loadConfig } from '../src/config.js';
import { createApp } from '../src/app.js';

export const TEMPAT = { id: 'abc123', nama: 'Soto Kudus Pak Anam', jenis: 'Warisan', kota: 'Bandung', alamat: 'Jl. Contoh', lat: -6.9034, lng: 107.6186,
  jam_buka: '06:30', jam_tutup: '15:00', fasilitas: 'kursi bayi, nursery room' };
export const BP = { arrivalAt: '2026-12-10T08:00:00+07:00', departAt: '2026-12-10T07:38:00+07:00', totalMinutes: 22, routeMinutes: 10, weatherMinutes: 2,
  bufferMinutes: 10, estimate: null, sourceStatus: { route: 'available', weather: 'available' } };
export const SS = { lat: -6.9034, lng: 107.6186, radius_m: 300, score: 56, label: 'Cukup', verified_report_count: 2, disability_barrier_count: 1,
  environment: { temperature_c: 23, rain_mm: 0, european_aqi: 74, pm2_5: 78, is_fallback: false } };
export const INS = { total_verified_reports: 2, disability_barrier_ratio: 0.5, dominant_issues: [{ category: 'no_ramp', count: 1 }], walkability_score: 56 };

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Fetch palsu. `rules` memetakan bagian URL -> fungsi/respons. Mencatat semua panggilan di `calls`. */
export function fakeFetch(rules) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body });
    for (const [part, handler] of Object.entries(rules)) {
      if (String(url).includes(part)) {
        const r = typeof handler === 'function' ? await handler(url, init, calls.filter((c) => c.url.includes(part)).length) : handler;
        if (r instanceof Response) return r;
        if (r === 'timeout') { const e = new Error('t'); e.name = 'TimeoutError'; throw e; }
        if (r === 'network') throw new TypeError('fetch failed');
        return json(r.status ?? 200, r.body);
      }
    }
    return json(404, { message: 'tidak ada aturan' });
  };
  fn.calls = calls;
  return fn;
}

export const sehat = () => ({
  '/tempat/abc123': { body: TEMPAT },
  '/recommendations/preview': { body: BP },
  '/walkability': { body: SS },
  '/insights': { body: INS },
  '/auth/auth-refresh': { body: { token: 'x' } },
});

export function buatApp({ rules = sehat(), env = {}, now } = {}) {
  const config = loadConfig({ BERANGKATPAS_API_KEY: 'bp_uji', STEPSAFE_API_KEY: 'stepsafe_key_uji', REQUIRE_AUTH: 'false', ...env });
  const fetchImpl = fakeFetch(rules);
  const logs = [];
  const app = createApp({ config, fetchImpl, now, log: (e) => logs.push(e), sleep: async () => {} });
  return { app, fetchImpl, logs, config };
}

export async function panggil(app, path, headers = {}) {
  const server = app.listen(0);
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { headers });
    return { status: res.status, body: await res.json(), headers: res.headers };
  } finally { server.close(); }
}

export const Q = 'tempat_id=abc123&origin_lat=-6.9024&origin_lng=107.6188&date=2026-12-10&arrival_time=08:00&mode=motorcycle';
