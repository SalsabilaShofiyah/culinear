import test from 'node:test';
import assert from 'node:assert/strict';
import { buatApp, panggil, sehat, Q, BP, SS } from './helpers.js';

test('berhasil: menggabungkan katalog sendiri, BerangkatPas, dan StepSafe', async () => {
  const { app, fetchImpl } = buatApp();
  const r = await panggil(app, `/v1/rencana?${Q}&persona=balita,kursi_roda`);
  assert.equal(r.status, 200);
  assert.equal(r.body.tempat.nama, 'Soto Kudus Pak Anam');
  assert.equal(r.body.keberangkatan.berangkat_pukul, BP.departAt);
  assert.equal(r.body.kondisi_sekitar.walkability, SS.score);
  assert.equal(r.body.keyakinan, 'penuh');
  assert.equal(r.body.kecocokan_rombongan.anggota_paling_rentan, 'kursi_roda');
  // header kunci mitra benar, dikirim dari server
  const bp = fetchImpl.calls.find((c) => c.url.includes('/recommendations/preview'));
  assert.equal(bp.method, 'POST');
  assert.equal(bp.headers['X-API-Key'], 'bp_uji');
  assert.deepEqual(JSON.parse(bp.body).destination, { lat: -6.9034, lng: 107.6186 });
  const ss = fetchImpl.calls.find((c) => c.url.includes('/walkability'));
  assert.equal(ss.headers['X-API-Key'], 'stepsafe_key_uji');
});

test('respons tidak pernah membocorkan kunci mitra', async () => {
  const { app } = buatApp();
  const r = await panggil(app, `/v1/rencana?${Q}`);
  const teks = JSON.stringify(r.body);
  assert.ok(!teks.includes('bp_uji') && !teks.includes('stepsafe_key_uji'));
});

test('BerangkatPas mati (timeout): tetap 200, StepSafe dipakai, ada pesan jelas', async () => {
  const rules = { ...sehat(), '/recommendations/preview': 'timeout' };
  const { app } = buatApp({ rules });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.keberangkatan, null);
  assert.equal(r.body.status_sumber.berangkatpas.status, 'unavailable');
  assert.equal(r.body.status_sumber.berangkatpas.error.code, 'TIMEOUT');
  assert.equal(r.body.keyakinan, 'sebagian');
  assert.match(r.body.catatan.join(' '), /BerangkatPas tidak dapat dijangkau/);
});

test('StepSafe 401 (kunci dicabut): tetap 200, skor dihitung tanpa data trotoar', async () => {
  const rules = { ...sehat(), '/walkability': { status: 401, body: { error: 'UNAUTHORIZED', message: 'x' } }, '/insights': { status: 401, body: { error: 'UNAUTHORIZED' } } };
  const { app } = buatApp({ rules });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.kondisi_sekitar, null);
  assert.equal(r.body.status_sumber.stepsafe_walkability.error.code, 'AUTH');
  assert.match(r.body.catatan.join(' '), /StepSafe/);
});

test('semua mitra mati: tetap menjawab dari katalog sendiri, keyakinan rendah', async () => {
  const rules = { ...sehat(), '/recommendations/preview': 'network', '/walkability': 'timeout', '/insights': 'timeout' };
  const { app } = buatApp({ rules });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.keyakinan, 'rendah');
  assert.equal(r.body.tempat.id, 'abc123');
});

test('cache: panggilan kedua yang sama tidak memanggil mitra lagi', async () => {
  const { app, fetchImpl } = buatApp();
  await panggil(app, `/v1/rencana?${Q}`);
  const sebelum = fetchImpl.calls.length;
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(fetchImpl.calls.length, sebelum);
  assert.equal(r.body.status_sumber.berangkatpas.status, 'cache');
});

test('cache basi dipakai saat mitra gangguan (status stale)', async () => {
  let t = 1_000_000;
  let mati = false;
  const rules = { ...sehat(), '/recommendations/preview': () => (mati ? 'timeout' : { body: BP }) };
  const { app } = buatApp({ rules, now: () => t });
  await panggil(app, `/v1/rencana?${Q}`);
  t += 30 * 60 * 1000; // lewat 15 menit, belum lewat 24 jam
  mati = true;
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.body.status_sumber.berangkatpas.status, 'stale');
  assert.equal(r.body.keberangkatan.berangkat_pukul, BP.departAt);
  assert.match(r.body.catatan.join(' '), /data lama/);
});

test('503 sementara dari BerangkatPas diulang sekali lalu berhasil', async () => {
  const rules = { ...sehat(), '/recommendations/preview': (u, i, n) => (n === 1 ? { status: 503, body: { error: { code: 'X', message: 'sibuk' } } } : { body: BP }) };
  const { app, fetchImpl } = buatApp({ rules });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.body.status_sumber.berangkatpas.status, 'ok');
  assert.equal(fetchImpl.calls.filter((c) => c.url.includes('/preview')).length, 2);
});

test('400 dari mitra tidak diulang', async () => {
  const rules = { ...sehat(), '/recommendations/preview': { status: 400, body: { error: { code: 'INVALID_JSON', message: 'rusak' } } } };
  const { app, fetchImpl } = buatApp({ rules });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.body.status_sumber.berangkatpas.error.code, 'BAD_REQUEST');
  assert.equal(fetchImpl.calls.filter((c) => c.url.includes('/preview')).length, 1);
});

test('tempat tidak ada: 404; katalog mati tanpa cache: 502', async () => {
  const a = buatApp({ rules: { ...sehat(), '/tempat/abc123': { status: 404, body: { message: 'x' } } } });
  assert.equal((await panggil(a.app, `/v1/rencana?${Q}`)).status, 404);
  const b = buatApp({ rules: { ...sehat(), '/tempat/abc123': 'network' } });
  const r = await panggil(b.app, `/v1/rencana?${Q}`);
  assert.equal(r.status, 502);
  assert.equal(r.body.error.code, 'KATALOG_UNAVAILABLE');
});

test('validasi input: 400 dengan pesan jelas', async () => {
  const { app } = buatApp();
  for (const [q, kata] of [
    ['tempat_id=abc123&origin_lat=999&origin_lng=107&date=2026-12-10&arrival_time=08:00', /origin_lat/],
    [`${Q.replace('date=2026-12-10', 'date=2026-02-30')}`, /date/],
    [`${Q.replace('08:00', '25:00')}`, /arrival_time/],
    [`${Q}&persona=alien`, /persona/],
    [`${Q.replace('motorcycle', 'pesawat')}`, /mode/],
    ['origin_lat=1', /tempat_id/],
  ]) {
    const r = await panggil(app, `/v1/rencana?${q}`);
    assert.equal(r.status, 400, q);
    assert.match(r.body.error.message, kata);
  }
});

test('tidak ada kunci mitra: sumber unavailable dengan pesan, bukan crash', async () => {
  const { app } = buatApp({ env: { BERANGKATPAS_API_KEY: '', STEPSAFE_API_KEY: '' } });
  const r = await panggil(app, `/v1/rencana?${Q}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.status_sumber.berangkatpas.error.code, 'KUNCI_BELUM_DIISI');
});

test('login: tanpa token 401, token salah 401, token benar 200, akun mati 503', async () => {
  const on = { REQUIRE_AUTH: 'true' };
  const a = buatApp({ env: on });
  assert.equal((await panggil(a.app, `/v1/rencana?${Q}`)).status, 401);
  const b = buatApp({ env: on, rules: { ...sehat(), '/auth/auth-refresh': { status: 401, body: { message: 'x' } } } });
  assert.equal((await panggil(b.app, `/v1/rencana?${Q}`, { Authorization: 'Bearer salah' })).status, 401);
  assert.equal((await panggil(a.app, `/v1/rencana?${Q}`, { Authorization: 'Bearer benar' })).status, 200);
  const c = buatApp({ env: on, rules: { ...sehat(), '/auth/auth-refresh': 'network' } });
  assert.equal((await panggil(c.app, `/v1/rencana?${Q}`, { Authorization: 'Bearer x' })).status, 503);
});

test('pembatas laju: lewat batas per menit dibalas 429 dengan Retry-After', async () => {
  const { app } = buatApp({ env: { RATE_LIMIT_PER_MIN: '2' } });
  const server = app.listen(0);
  try {
    const u = `http://127.0.0.1:${server.address().port}/v1/rencana?${Q}`;
    const s = [];
    for (let i = 0; i < 3; i++) s.push(await fetch(u));
    assert.deepEqual(s.map((x) => x.status), [200, 200, 429]);
    assert.ok(s[2].headers.get('retry-after'));
  } finally { server.close(); }
});

test('log pemanggilan mitra tidak memuat kunci', async () => {
  const { app, logs } = buatApp();
  await panggil(app, `/v1/rencana?${Q}`);
  assert.ok(logs.some((l) => l.source === 'berangkatpas' && l.status === 200));
  assert.ok(!JSON.stringify(logs).includes('bp_uji'));
});

test('/v1/status melaporkan mitra up/down', async () => {
  const rules = { ...sehat(), '/api/health': (u) => (String(u).includes('tubesenamsks') ? { body: { status: 'ok' } } : 'timeout'), '/tempat/__ping__': { status: 404, body: {} } };
  const { app } = buatApp({ rules });
  const r = await panggil(app, '/v1/status');
  assert.equal(r.body.mitra.berangkatpas.status, 'up');
  assert.equal(r.body.mitra.stepsafe.status, 'down');
});
