// Alur utama "Rencana Kunjungan": katalog CuliNear + BerangkatPas + StepSafe -> satu jawaban.
import { PERSONA, hitungKecocokan, bukaPadaJam } from './kecocokan.js';

export class InputError extends Error {
  constructor(message) { super(message); this.code = 'INVALID_INPUT'; }
}

const MODE = ['walk', 'motorcycle', 'car'];

export function validasiInput(q) {
  const num = (v, min, max, nama) => {
    const n = Number(v);
    if (v === undefined || v === '' || !Number.isFinite(n) || n < min || n > max) throw new InputError(`${nama} wajib angka ${min} sampai ${max}`);
    return n;
  };
  const tempatId = String(q.tempat_id ?? '');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(tempatId)) throw new InputError('tempat_id wajib diisi (huruf/angka)');
  const origin = { lat: num(q.origin_lat, -90, 90, 'origin_lat'), lng: num(q.origin_lng, -180, 180, 'origin_lng') };
  const date = String(q.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
      new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw new InputError('date wajib tanggal valid YYYY-MM-DD');
  const arrivalTime = String(q.arrival_time ?? '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime)) throw new InputError('arrival_time wajib format HH:mm (00:00 sampai 23:59)');
  const mode = String(q.mode ?? 'motorcycle');
  if (!MODE.includes(mode)) throw new InputError(`mode wajib salah satu dari ${MODE.join(', ')}`);
  const persona = String(q.persona ?? 'umum').split(',').map((s) => s.trim()).filter(Boolean);
  if (!persona.length || persona.some((p) => !PERSONA.includes(p))) throw new InputError(`persona wajib daftar dari ${PERSONA.join(', ')}`);
  return { tempatId, origin, date, arrivalTime, mode, persona: [...new Set(persona)] };
}

/** Pesan ramah per sumber untuk ditampilkan di aplikasi. */
function catatanSumber(nama, r) {
  if (r.status === 'ok' || r.status === 'cache') return null;
  const pesan = {
    berangkatpas: { stale: 'Estimasi jam berangkat memakai data lama karena BerangkatPas sedang terganggu.', unavailable: 'Estimasi jam berangkat belum tersedia sementara (BerangkatPas tidak dapat dijangkau). Coba lagi nanti.' },
    stepsafe: { stale: 'Kondisi trotoar memakai data lama karena StepSafe sedang terganggu.', unavailable: 'Data kondisi trotoar belum tersedia sementara (StepSafe tidak dapat dijangkau). Skor dihitung tanpa data ini.' },
    insights: { stale: 'Ringkasan kawasan memakai data lama.', unavailable: 'Ringkasan kawasan belum tersedia.' },
  };
  return pesan[nama][r.status];
}

export async function buatRencana(input, { culinear, berangkatpas, stepsafe }, reqId) {
  const tempatRes = await culinear.getTempat(input.tempatId, reqId);
  if (tempatRes.status === 'unavailable') {
    const e = tempatRes.error;
    const err = new Error(e.upstream_status === 404 ? 'Tempat tidak ditemukan' : 'Katalog CuliNear tidak dapat dijangkau dan tidak ada data tersimpan');
    err.httpStatus = e.upstream_status === 404 ? 404 : 502;
    err.code = e.upstream_status === 404 ? 'TEMPAT_NOT_FOUND' : 'KATALOG_UNAVAILABLE';
    throw err;
  }
  const tempat = tempatRes.data;
  const punyaKoordinat = Number.isFinite(tempat.lat) && Number.isFinite(tempat.lng) && !(tempat.lat === 0 && tempat.lng === 0);
  const dest = { lat: tempat.lat, lng: tempat.lng };

  const kosong = { status: 'unavailable', data: null, error: { code: 'TANPA_KOORDINAT', message: 'Tempat belum punya koordinat' } };
  const [rute, walk, insight] = punyaKoordinat
    ? await Promise.all([
        berangkatpas.preview({ origin: input.origin, destination: dest, date: input.date, arrivalTime: input.arrivalTime, mode: input.mode }, reqId),
        stepsafe.walkability(dest, reqId),
        stepsafe.insights(dest, reqId),
      ])
    : [kosong, kosong, kosong];

  const kecocokan = hitungKecocokan({
    persona: input.persona, tempat, walkability: walk.data, rute: rute.data, mode: input.mode, arrivalTime: input.arrivalTime,
  });

  const catatan = [catatanSumber('berangkatpas', rute), catatanSumber('stepsafe', walk), catatanSumber('insights', insight)].filter(Boolean);
  const buka = bukaPadaJam(tempat, input.arrivalTime);
  if (buka === false) catatan.push(`Tempat ini tutup pada jam ${input.arrivalTime} (buka ${tempat.jam_buka}-${tempat.jam_tutup}).`);
  if (rute.data?.sourceStatus?.weather === 'unavailable') catatan.push('Prakiraan hujan tidak tersedia untuk tanggal ini.');
  if (walk.data && walk.data.verified_report_count === 0) catatan.push('Belum ada laporan trotoar warga di sekitar tempat ini.');

  const sumber = [rute, walk, insight];
  const jumlahOk = sumber.filter((s) => s.status === 'ok' || s.status === 'cache').length;
  return {
    tempat: { id: tempat.id, nama: tempat.nama, jenis: tempat.jenis, kota: tempat.kota, alamat: tempat.alamat, lat: tempat.lat, lng: tempat.lng,
      jam_buka: tempat.jam_buka, jam_tutup: tempat.jam_tutup, fasilitas: tempat.fasilitas, buka_saat_tiba: buka },
    keberangkatan: rute.data ? {
      berangkat_pukul: rute.data.departAt, tiba_pukul: rute.data.arrivalAt, total_menit: rute.data.totalMinutes,
      rute_menit: rute.data.routeMinutes, tambahan_hujan_menit: rute.data.weatherMinutes, cadangan_menit: rute.data.bufferMinutes,
      catatan_moda: rute.data.estimate ?? null, mode: input.mode,
    } : null,
    kondisi_sekitar: walk.data ? {
      walkability: walk.data.score, label: walk.data.label, laporan_terverifikasi: walk.data.verified_report_count,
      hambatan_disabilitas: walk.data.disability_barrier_count, lingkungan: walk.data.environment,
      isu_dominan: insight.data?.dominant_issues ?? [], rasio_hambatan_disabilitas: insight.data?.disability_barrier_ratio ?? null,
    } : null,
    kecocokan_rombongan: kecocokan,
    keyakinan: jumlahOk === 3 ? 'penuh' : jumlahOk >= 1 ? 'sebagian' : 'rendah',
    status_sumber: {
      culinear: tempatRes.status,
      berangkatpas: { status: rute.status, ...(rute.error ? { error: rute.error } : {}), ...(rute.umur_detik !== undefined ? { umur_detik: rute.umur_detik } : {}) },
      stepsafe_walkability: { status: walk.status, ...(walk.error ? { error: walk.error } : {}), ...(walk.umur_detik !== undefined ? { umur_detik: walk.umur_detik } : {}) },
      stepsafe_insights: { status: insight.status, ...(insight.error ? { error: insight.error } : {}) },
    },
    catatan,
    atribusi: 'Rute: OSRM / © OpenStreetMap contributors · Cuaca dan AQI: Open-Meteo',
  };
}
