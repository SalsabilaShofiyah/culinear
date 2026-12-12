import express from 'express';
import { TtlCache } from './cache.js';
import { createCulinearClient } from './clients/culinear.js';
import { createBerangkatPasClient } from './clients/berangkatpas.js';
import { createStepSafeClient } from './clients/stepsafe.js';
import { buatRencana, validasiInput, InputError } from './rencana.js';
import { randomUUID } from 'node:crypto';

const galat = (res, status, code, message, extra = {}) => res.status(status).json({ error: { code, message, ...extra } });

export function createApp({ config, fetchImpl = fetch, now = () => Date.now(), log = (e) => console.log(JSON.stringify({ ts: new Date().toISOString(), ...e })), sleep } = {}) {
  const cache = new TtlCache({ now });
  const deps = { config, cache, fetchImpl, log, sleep };
  const culinear = createCulinearClient(deps);
  const berangkatpas = createBerangkatPasClient(deps);
  const stepsafe = createStepSafeClient(deps);
  const tokenOk = new TtlCache({ now });
  const hits = new Map(); // klien -> { mulai, n }

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => { req.id = randomUUID().slice(0, 8); res.set('X-Request-Id', req.id); next(); });

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'culinear-integrasi' }));

  // Pembatas per klien: melindungi kuota kunci mitra (BerangkatPas 5 r/s, StepSafe 10 r/s).
  const batasi = (req, res, next) => {
    const id = (req.get('authorization') || req.ip || 'anon').slice(-40);
    const t = now();
    const h = hits.get(id);
    if (!h || t - h.mulai > 60_000) { hits.set(id, { mulai: t, n: 1 }); return next(); }
    if (++h.n > config.rateLimitPerMin) {
      const tunggu = Math.max(1, Math.ceil((60_000 - (t - h.mulai)) / 1000));
      res.set('Retry-After', String(tunggu));
      return galat(res, 429, 'TOO_MANY_REQUESTS', `Terlalu sering. Coba lagi dalam ${tunggu} detik.`);
    }
    next();
  };

  const wajibLogin = async (req, res, next) => {
    if (!config.requireAuth) return next();
    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    if (!m) return galat(res, 401, 'UNAUTHORIZED', 'Masuk dulu: kirim header Authorization: Bearer <token CuliNear>.');
    if (tokenOk.get(m[1], 60_000)) return next();
    const v = await culinear.verifikasiToken(m[1], req.id);
    if (v.valid) { tokenOk.set(m[1], true); return next(); }
    if (v.unreachable) return galat(res, 503, 'AUTH_UNAVAILABLE', 'Login belum dapat diperiksa karena layanan akun sedang tidak terjangkau. Coba lagi sebentar.');
    return galat(res, 401, 'UNAUTHORIZED', 'Token tidak valid atau kedaluwarsa. Silakan masuk lagi.');
  };

  app.get('/v1/rencana', batasi, wajibLogin, async (req, res) => {
    let input;
    try { input = validasiInput(req.query); }
    catch (e) { if (e instanceof InputError) return galat(res, 400, e.code, e.message); throw e; }
    try {
      res.json(await buatRencana(input, { culinear, berangkatpas, stepsafe }, req.id));
    } catch (e) {
      if (e.httpStatus) return galat(res, e.httpStatus, e.code, e.message);
      log({ reqId: req.id, error: 'internal', message: e.message });
      galat(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan di layanan integrasi.');
    }
  });

  // Status mitra: untuk dicek sebelum demo dan sebagai bukti ketersediaan.
  app.get('/v1/status', async (req, res) => {
    const cek = async (nama, fn) => {
      const t0 = Date.now();
      try { const r = await fn(req.id); return [nama, { status: 'up', http: r.status, ms: Date.now() - t0 }]; }
      catch (e) { return [nama, { status: 'down', alasan: e.kind || 'error', ms: Date.now() - t0 }]; }
    };
    const hasil = Object.fromEntries(await Promise.all([
      cek('berangkatpas', (id) => berangkatpas.health(id)),
      cek('stepsafe', (id) => stepsafe.health(id)),
      cek('culinear', async (id) => ({ status: (await culinear.getTempat('__ping__', id)).error?.upstream_status === 404 ? 404 : 200 })),
    ]));
    res.json({ layanan: 'culinear-integrasi', mitra: hasil });
  });

  app.use((req, res) => galat(res, 404, 'NOT_FOUND', 'Path tidak ditemukan.'));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    log({ reqId: req.id, error: 'unhandled', message: err.message });
    galat(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan di layanan integrasi.');
  });
  return app;
}
