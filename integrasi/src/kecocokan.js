// Skor Kecocokan Rombongan: murni fungsi (tanpa jaringan) agar mudah diuji.
// Prinsip: rombongan hanya senyaman anggota yang paling rentan, jadi skor rombongan = skor persona terendah.

export const PERSONA = ['umum', 'balita', 'lansia', 'kursi_roda'];

const has = (fasilitas, ...kata) => {
  const f = String(fasilitas || '').toLowerCase();
  return kata.some((k) => f.includes(k));
};
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

export function labelSkor(s) {
  if (s >= 80) return 'Sangat cocok';
  if (s >= 60) return 'Cocok';
  if (s >= 40) return 'Perlu persiapan';
  return 'Kurang cocok';
}

/**
 * @param {object} p
 * @param {string[]} p.persona
 * @param {object} p.tempat      data katalog CuliNear (fasilitas, jam_buka, jam_tutup)
 * @param {object|null} p.walkability  respons StepSafe /walkability atau null
 * @param {object|null} p.rute         respons BerangkatPas atau null
 * @param {string} p.mode
 * @param {string} p.arrivalTime  HH:mm
 */
export function hitungKecocokan({ persona, tempat, walkability, rute, mode, arrivalTime }) {
  const wk = walkability?.score ?? null;
  const env = walkability?.environment || {};
  const hambatan = walkability?.disability_barrier_count ?? 0;
  const aqi = env.european_aqi ?? null;
  const hujan = (rute?.weatherMinutes ?? 0) > 0 || (env.rain_mm ?? 0) > 0;
  const jalan = rute?.routeMinutes ?? null;
  const tutup = bukaPadaJam(tempat, arrivalTime) === false;

  const hasil = persona.map((p) => {
    let skor = 100;
    const alasan = [];
    const kurang = (n, teks) => { skor -= n; alasan.push(`-${n}: ${teks}`); };

    if (tutup) kurang(40, `tempat tutup pada jam tiba ${arrivalTime}`);

    if (p === 'kursi_roda') {
      if (!has(tempat?.fasilitas, 'kursi roda', 'lift')) kurang(25, 'tempat belum mencantumkan akses kursi roda');
      if (hambatan > 0) kurang(Math.min(30, hambatan * 10), `${hambatan} hambatan akses disabilitas dilaporkan warga di sekitar tempat (StepSafe)`);
      if (wk !== null && wk < 40) kurang(15, `walkability sekitar rendah (${wk}/100)`);
      else if (wk !== null && wk < 60) kurang(5, `walkability sekitar sedang (${wk}/100)`);
    } else if (p === 'lansia') {
      if (!has(tempat?.fasilitas, 'kursi roda', 'lift', 'meja rendah')) kurang(10, 'tidak ada akses landai, lift, atau meja rendah');
      if (wk !== null && wk < 40) kurang(20, `walkability sekitar rendah (${wk}/100)`);
      else if (wk !== null && wk < 60) kurang(10, `walkability sekitar sedang (${wk}/100)`);
      if (hujan) kurang(10, 'ada prakiraan hujan, jalan licin');
      if (mode === 'walk' && jalan !== null && jalan > 20) kurang(15, `jalan kaki ${jalan} menit terlalu jauh`);
    } else if (p === 'balita') {
      if (!has(tempat?.fasilitas, 'kursi bayi', 'nursery')) kurang(20, 'tidak ada kursi bayi atau ruang menyusui');
      if (aqi !== null && aqi >= 80) kurang(15, `kualitas udara buruk (AQI ${aqi})`);
      else if (aqi !== null && aqi >= 50) kurang(8, `kualitas udara sedang (AQI ${aqi})`);
      if (hujan) kurang(10, 'ada prakiraan hujan');
      if (mode === 'walk' && jalan !== null && jalan > 20) kurang(10, `jalan kaki ${jalan} menit terlalu jauh untuk balita`);
    } else {
      if (wk !== null && wk < 40) kurang(10, `walkability sekitar rendah (${wk}/100)`);
      if (hujan) kurang(5, 'ada prakiraan hujan');
    }
    const s = clamp(skor);
    return { persona: p, skor: s, label: labelSkor(s), alasan };
  });

  const skor = hasil.length ? Math.min(...hasil.map((h) => h.skor)) : 0;
  const paling = hasil.find((h) => h.skor === skor);
  return { skor, label: labelSkor(skor), anggota_paling_rentan: paling?.persona ?? null, per_persona: hasil };
}

/** true/false bila jam buka-tutup diketahui, null bila tidak. Mendukung jam tutup lewat tengah malam. */
export function bukaPadaJam(tempat, hhmm) {
  const re = /^\d{2}:\d{2}$/;
  if (!re.test(tempat?.jam_buka || '') || !re.test(tempat?.jam_tutup || '') || !re.test(hhmm || '')) return null;
  const m = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const [b, t, x] = [m(tempat.jam_buka), m(tempat.jam_tutup), m(hhmm)];
  return b <= t ? x >= b && x <= t : x >= b || x <= t;
}
