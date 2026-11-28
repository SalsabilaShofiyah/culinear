# CuliNear: Microservice

CuliNear adalah platform rekomendasi tempat makan dan rute kuliner untuk wisatawan, dengan ulasan yang diberi label persona (balita, lansia, pengguna kursi roda) dan Skor Kecocokan Rombongan. Repositori ini berisi microservice inti untuk Tugas 2 Tugas Besar TST (II3160) x PAWM (II3140), kelompok TheDeadliners, kelas K02.

- Anggota: Tiara Clianta Andiwi (18224078) dan Salsabila Shofiyah (18224088)
- URL API: https://thedeadliners.stei.site/api
- Repositori: https://github.com/SalsabilaShofiyah/culinear
- Teknologi: PocketBase 0.40.5, Nginx 1.28, Docker Compose, Cloudflare Tunnel

## Arsitektur

Request masuk lewat Cloudflare Tunnel ke gateway Nginx. Gateway meneruskan ke tiga service PocketBase, masing-masing dengan database SQLite sendiri. Tidak ada tabel yang dipakai bersama antar service.

| Service | Isi | Route di gateway |
|---|---|---|
| katalog-service | koleksi `tempat` dan `hidangan` | `/api/tempat`, `/api/hidangan` |
| account-service | `users`, `rombongan`, `anggota` | `/api/auth`, `/api/rombongan`, `/api/anggota` |
| review-service | koleksi `ulasan` | `/api/ulasan` |

Semua kontainer memakai `restart: unless-stopped` serta batas memori dan CPU. Port dashboard PocketBase hanya terbuka di localhost.

Saat ini seluruh tumpukan dijalankan di laptop karena STB kelompok masih tertinggal di laboratorium. Alamat tetapnya dipasang oleh asisten pada tunnel kelas (`thedeadliners.stei.site`, path `/api` diteruskan ke `localhost:80`). Agar `localhost:80` itu menuju gateway, kontainer tunnel memakai `network_mode: "service:gateway"` pada `docker-compose.yml`.

Pemetaan ke desain DDD: katalog-service mewakili konteks Katalog Kuliner, account-service mewakili Akun dan Peran serta Profil Rombongan dan Persona, dan review-service mewakili Ulasan Persona. Rute Kuliner dan Skor Kecocokan Rombongan dikerjakan pada tahap integrasi.

## Daftar endpoint

| Method | Path | Auth | Fungsi |
|---|---|---|---|
| GET | `/api/health` | Tidak | Cek gateway, respons `{"gateway":"ok"}` |
| GET | `/api/tempat?perPage=5&sort=-created` | Tidak | Daftar tempat (hanya yang sudah dikurasi) |
| GET | `/api/tempat?filter=jenis='Warisan'` | Tidak | Filter jenis: Warisan, Legenda Lokal, Kekinian |
| GET | `/api/tempat/{id}` | Tidak | Detail satu tempat beserta cerita |
| GET | `/api/hidangan?filter=tempat='{id}'` | Tidak | Hidangan satu tempat, ada tingkat langka (umum, jarang, langka) |
| POST | `/api/auth/records` | Tidak | Daftar akun (email, password, passwordConfirm, peran) |
| POST | `/api/auth/auth-with-password` | Tidak | Login, mengembalikan token JWT |
| POST | `/api/rombongan` | Bearer | Buat profil rombongan |
| GET | `/api/rombongan` | Bearer | Daftar rombongan milik pengguna |
| POST | `/api/anggota` | Bearer | Tambah anggota rombongan beserta persona |
| GET | `/api/anggota?filter=rombongan='{id}'` | Bearer | Daftar anggota satu rombongan |
| DELETE | `/api/anggota/{id}` | Bearer | Hapus anggota |
| GET | `/api/ulasan?filter=tempat_id='{id}'` | Tidak | Ulasan satu tempat |
| POST | `/api/ulasan` | Tidak | Tambah ulasan berlabel persona, rating 1 sampai 5 |

Aturan akses disimpan di API Rules PocketBase. Tempat dan hidangan hanya bisa diubah admin. Rombongan dan anggota hanya bisa dibaca dan diubah oleh pemiliknya. Ulasan dengan rating di luar 1 sampai 5 ditolak (400).

## Cara mendapat akses

Endpoint tempat, hidangan, dan ulasan bisa dipanggil tanpa kunci. Endpoint rombongan dan anggota butuh token:

1. Daftar akun lewat `POST /api/auth/records`.
2. Login lewat `POST /api/auth/auth-with-password` dengan `identity` dan `password`, lalu simpan `token` dari respons.
3. Kirim header `Authorization: Bearer <token>`.

### Akses untuk kelompok lain (X-API-Key)

Kelompok lain memanggil jalur `/api/partner/...` dengan header `X-API-Key`. Jalur ini hanya mengizinkan GET dan dibatasi 10 permintaan per detik per kunci.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/partner/tempat` | Daftar tempat (mendukung `perPage`, `page`, `filter`) |
| GET | `/api/partner/hidangan` | Hidangan, dapat difilter per tempat |
| GET | `/api/partner/ulasan` | Ulasan berlabel persona |

```bash
curl -H "X-API-Key: <kunci>" "https://thedeadliners.stei.site/api/partner/tempat?perPage=2"
```

Kunci dibagikan satu per kelompok dan dapat dicabut dengan menghapus barisnya dari `gateway/apikeys.conf` (file ini tidak disimpan di repositori, contohnya ada di `gateway/apikeys.conf.example`). Kontrak lengkap ada di `openapi.yaml`. Untuk mencoba endpoint yang memakai login, hubungi kami untuk akun uji.

## Contoh request

```bash
BASE=https://thedeadliners.stei.site/api
curl $BASE/health
curl "$BASE/tempat?perPage=2&sort=-created"
curl -X POST $BASE/auth/records -H "Content-Type: application/json" \
  -d '{"email":"uji@example.com","password":"Password123","passwordConfirm":"Password123","peran":"wisatawan"}'
curl -X POST $BASE/auth/auth-with-password -H "Content-Type: application/json" \
  -d '{"identity":"uji@example.com","password":"Password123"}'
curl -X POST $BASE/ulasan -H "Content-Type: application/json" \
  -d '{"tempat_id":"<id tempat>","penulis":"Tia","persona":"balita","rating":4,"komentar":"Ada nursery room."}'
```

Contoh respons daftar mengikuti format PocketBase: `{"page":1,"perPage":2,"totalItems":6,"totalPages":3,"items":[...]}`. Koleksi Postman ada di folder `postman/`, contoh REST Client ada di `api.http`.

## Menjalankan sendiri

Butuh Docker dan Docker Compose.

```bash
cp .env.example .env     # isi PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD, dan TUNNEL_TOKEN (jika ada)
cp gateway/apikeys.conf.example gateway/apikeys.conf   # ganti kunci uji dengan kunci acak
docker compose --profile tunnel up -d --build   # alamat tetap, butuh TUNNEL_TOKEN
# atau URL sementara tanpa token:
docker compose --profile quick up -d --build
docker compose ps
curl http://localhost:8080/api/health
```

Skema koleksi dan data uji dipasang otomatis oleh migrasi di `pocketbase/migrations/`. Akun admin dibuat dari `.env`. Dashboard tiap service ada di `http://127.0.0.1:8091/_/` (katalog), `8092` (account), dan `8093` (review). Semua data di repositori ini adalah data uji.

## Keterbatasan

- Rute Kuliner, Skor Kecocokan Rombongan, dan check-in valid sebagai syarat ulasan belum ada di tahap ini.
- Ulasan belum diverifikasi lewat Kunjungan Kuliner karena antar service tidak berbagi data.
- Tempat baru hanya bisa ditambah admin. Alur pemilik tempat dan kurasi warga lokal belum dibuat.
