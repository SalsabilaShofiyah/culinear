# Teks kesepakatan integrasi (untuk dimasukkan ke README masing-masing kelompok)

Tempel bagian yang sesuai ke README kelompok mitra lewat Pull Request atau Issue di repositori mereka,
dan bagian yang sama ke README CuliNear. Minta konfirmasi (komentar "setuju") di Issue/PR itu sebagai bukti
kesepakatan tertulis kedua belah pihak.

---------------------------------------------------------------------------

## A. Untuk README BerangkatPas (repo EmirMF/berangkatpas)

### Integrasi dengan CuliNear (K02 The Deadliners)
- Pemakai: layanan integrasi CuliNear (server ke server, bukan dari aplikasi mobile).
- Endpoint: `POST https://tubesenamsks.stei.site/api/v1/recommendations/preview`
- Autentikasi: `X-API-Key` satu kunci khusus untuk slug `the-deadliners`, disimpan di `.env` layanan CuliNear.
- Data dikirim: koordinat asal, koordinat tempat tujuan, `date`, `arrivalTime`, `mode` (tanpa data pribadi).
- Data dipakai: `departAt`, `totalMinutes`, `routeMinutes`, `weatherMinutes`, `bufferMinutes`, `sourceStatus`.
  Dipakai di fitur Rencana Kunjungan (saran jam berangkat dan penyesuaian skor kecocokan untuk lansia/balita saat hujan).
- Batas: 5 req/dtk per IP, body maks 32 KB. CuliNear menyimpan hasil di cache 15 menit per kombinasi
  koordinat-tanggal-jam-moda, timeout 8 detik, ulang 1 kali untuk 429/5xx.
- Bila BerangkatPas gangguan: CuliNear memakai cache lama (maks 24 jam, ditandai `stale`) atau menampilkan pesan
  "estimasi jam berangkat belum tersedia", dan tidak menjadi error.
- Atribusi di UI CuliNear: "Rute: OSRM / (c) OpenStreetMap contributors, Cuaca: Open-Meteo".
- Perubahan kontrak diumumkan lewat GitHub Issue minimal 1 hari sebelum berlaku. Kunci yang bocor dapat dicabut sepihak.
- Kontak: Tiara Clianta Andiwi (18224078), Salsabila Shofiyah (18224088).

## B. Untuk README StepSafe (repo evantanuri/StepSafe)

### Integrasi dengan CuliNear (K02 The Deadliners)
- Pemakai: layanan integrasi CuliNear (server ke server, bukan dari aplikasi mobile).
- Endpoint: `GET https://stepsafe.stei.fun/api/walkability` dan `GET https://stepsafe.stei.fun/api/insights`
  (`lat`, `lng` titik tempat makan, `radius=300`).
- Autentikasi: `X-API-Key` khusus CuliNear (`stepsafe_key_<nama-kelompok>_2026`), disimpan di `.env`, tidak di aplikasi.
- Data dipakai: `score`, `label`, `verified_report_count`, `disability_barrier_count`, `environment.*`,
  `dominant_issues`, `disability_barrier_ratio`. Dipakai di fitur Rencana Kunjungan: hambatan disabilitas
  menurunkan Skor Kecocokan untuk anggota kursi roda, walkability untuk lansia, AQI untuk balita.
- Batas: 10 req/dtk per IP (burst 20). CuliNear memakai cache 15 menit per area, timeout 6 detik,
  ulang 1 kali untuk 429/5xx.
- Bila StepSafe gangguan: cache lama (maks 6 jam, ditandai `stale`) atau pesan "data trotoar belum tersedia",
  skor tetap dihitung dari data sendiri.
- Atribusi di UI CuliNear: "Cuaca & AQI: Open-Meteo".
- Perubahan kontrak diumumkan lewat GitHub Issue minimal 1 hari sebelum berlaku.
- Kontak: Tiara Clianta Andiwi (18224078), Salsabila Shofiyah (18224088).

## C. Untuk README CuliNear (repo SalsabilaShofiyah/culinear dan culinear-app)

### Yang kami sediakan ke kelompok lain
- `GET /api/partner/tempat|hidangan|ulasan` dengan `X-API-Key`, hanya GET, 10 req/dtk per kunci (burst 20).
- Kunci satu per kelompok, dapat dicabut tanpa memengaruhi kelompok lain. Perubahan kontrak diumumkan lewat Issue.
### Yang kami pakai
- BerangkatPas dan StepSafe seperti bagian A dan B, lewat layanan integrasi (repo `culinear-integrasi`).
