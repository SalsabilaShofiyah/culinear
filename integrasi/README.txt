CuliNear Integrasi - Layanan Rencana Kunjungan
Kelompok K02 "The Deadliners" | II3160 TST x II3140 PWAM
Peran A (Backend & Bisnis): Tiara Clianta Andiwi (18224078)
Peran B (Mobile)          : Salsabila Shofiyah (18224088)

URL layanan   : <ISI SETELAH DEPLOY, mis. https://culinear-integrasi.onrender.com>
Repositori    : <ISI, mis. https://github.com/tiaracli/culinear-integrasi>
Dibuat di luar STB (lihat bagian "Mengapa tidak di STB").

1. TUJUAN
Satu pertanyaan pengguna: "Kalau rombongan saya (ada balita / lansia / pengguna kursi roda) mau makan
di tempat ini besok, kapan harus berangkat dan apakah cocok?" Layanan ini menjawabnya dengan menggabungkan
tiga sumber, dan hasilnya dipakai di layar Detail dan Rombongan aplikasi CuliNear:

  CuliNear (milik sendiri) : data tempat (koordinat, jam buka, fasilitas)  GET /api/tempat/{id}
  BerangkatPas (kelompok   : jam berangkat, estimasi rute, tambahan waktu hujan
    II3160 Emir & Ghaisan)   POST /api/v1/recommendations/preview
  StepSafe (kelompok K01   : walkability trotoar, jumlah hambatan disabilitas, AQI, cuaca, isu dominan
    Evan & Satria)           GET /api/walkability dan GET /api/insights

Data mitra dipakai untuk menghitung Skor Kecocokan Rombongan (bukan sekadar ditampilkan mentah). Contoh:
hambatan disabilitas dari StepSafe menurunkan skor untuk anggota kursi roda; peluang hujan dari BerangkatPas
menurunkan skor untuk lansia dan balita; jam berangkat dari BerangkatPas ditampilkan sebagai saran waktu.

2. ARSITEKTUR
  Aplikasi mobile --(Bearer JWT CuliNear, https)--> Layanan Integrasi --+--> CuliNear API (tempat, cek login)
                                                    (kunci mitra hanya   +--> BerangkatPas (X-API-Key, POST)
                                                     ada di .env server) +--> StepSafe     (X-API-Key, GET x2)
Kunci mitra TIDAK ada di aplikasi dan TIDAK ada di repositori (sesuai dokumen kedua mitra).

3. ENDPOINT
GET /health                 tanpa login   cek hidup
GET /v1/status              tanpa login   status BerangkatPas, StepSafe, CuliNear (up/down + ms), untuk dicek sebelum demo
GET /v1/rencana             Bearer JWT    rencana kunjungan. Query:
    tempat_id     wajib  id tempat dari katalog CuliNear
    origin_lat    wajib  -90..90        origin_lng wajib -180..180
    date          wajib  YYYY-MM-DD     arrival_time wajib HH:mm (WIB)
    mode          opsional walk | motorcycle | car (default motorcycle)
    persona       opsional daftar dipisah koma: umum, balita, lansia, kursi_roda (default umum)

Contoh:
  curl -H "Authorization: Bearer <token>" \
   "<URL>/v1/rencana?tempat_id=<id>&origin_lat=-6.9024&origin_lng=107.6188&date=2026-12-11&arrival_time=09:00&mode=motorcycle&persona=balita,kursi_roda"

Respons 200 (ringkas): tempat, keberangkatan{berangkat_pukul,total_menit,...}, kondisi_sekitar{walkability,
hambatan_disabilitas,...}, kecocokan_rombongan{skor,label,anggota_paling_rentan,per_persona[...alasan]},
keyakinan (penuh|sebagian|rendah), status_sumber{...}, catatan[], atribusi.
Kode galat: 400 input salah | 401 belum login/token salah | 404 tempat tidak ada | 429 terlalu sering (ada Retry-After)
 | 502 katalog tidak terjangkau dan tidak ada data tersimpan | 503 layanan akun tidak terjangkau.

4. KETAHANAN GANGGUAN
- Timeout: BerangkatPas 8 dtk, StepSafe 6 dtk, katalog 5 dtk (mengikuti saran dokumen masing-masing mitra).
- Ulang sekali hanya untuk 429/5xx dan galat jaringan cepat; timeout dan 4xx tidak diulang.
- Cache memori: segar 15 menit (sesuai saran mitra, hemat kuota 5 r/s BerangkatPas dan 10 r/s StepSafe).
  Bila mitra gangguan, cache lama tetap dipakai (BerangkatPas sampai 24 jam, StepSafe sampai 6 jam)
  dan ditandai status "stale" disertai catatan ramah ke pengguna.
- Degradasi bertahap: satu mitra mati -> tetap 200 dengan sumber lain; semua mitra mati -> tetap menjawab dari
  katalog sendiri dengan keyakinan "rendah". Layanan tidak pernah crash karena mitra.
- Pembatas laju per klien (default 30/menit) agar kuota kunci mitra tidak habis oleh satu pengguna.
- Kunci mitra ditolak (401) -> sumber berstatus unavailable dan pesan "tidak dapat dijangkau", bukan error 500.

5. KESEPAKATAN DENGAN KELOMPOK LAIN
Teks kesepakatan tertulis (untuk dimasukkan ke README kedua kelompok) ada di KESEPAKATAN_INTEGRASI.md.
  BerangkatPas : POST /api/v1/recommendations/preview, X-API-Key, 5 req/dtk per IP (burst 10), maks 32 KB.
  StepSafe     : GET /api/walkability dan /api/insights, X-API-Key, 10 req/dtk per IP (burst 20).

6. MENJALANKAN
  Butuh Node 22+.
  cp .env.example .env        (isi BERANGKATPAS_API_KEY dan STEPSAFE_API_KEY dari pengelola masing-masing)
  npm install
  npm start                   (atau: docker build -t culinear-integrasi . && docker run --env-file .env -p 3000:3000 culinear-integrasi)
  npm test                    (23 tes; memakai fetch palsu, tidak memanggil mitra sungguhan)

7. MENGAPA TIDAK DI STB
STB hanya 1 perangkat dengan batas memori/CPU ketat dan sudah menjalankan 3 service PocketBase + gateway
+ tunnel. Layanan integrasi menyimpan kunci kelompok lain dan melakukan panggilan keluar tambahan, sehingga
dipisah agar (a) kegagalan integrasi tidak menjatuhkan layanan inti, (b) beban STB tidak bertambah, (c) sesuai
aturan tugas bahwa layanan integrasi di luar STB. Alternatif yang dipilih: <ISI: Render / Railway / Fly.io / laptop + tunnel>.

8. BUKTI
  scripts/bukti.sh menjalankan 7 skenario (sukses, tanpa token, input salah, cache, status mitra) dan menyimpan
  keluarannya ke bukti/. Log server berformat JSON satu baris per panggilan mitra (source, status, ms, attempt),
  tanpa kunci. Tambahkan tangkapan layar Swagger/Postman mitra dan log skenario "mitra mati".

9. BATASAN
- Cache hanya di memori; hilang saat layanan restart.
- Skor Kecocokan adalah heuristik transparan (alasan tiap pengurang ada di respons), bukan model statistik.
- BerangkatPas memakai profil mobil untuk motor dan tidak memuat lalu lintas real-time (dari dokumennya).
