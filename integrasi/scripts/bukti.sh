#!/usr/bin/env bash
# Mengumpulkan bukti pemanggilan untuk laporan/README. Pemakaian:
#   BASE=https://<url-layanan-integrasi> TOKEN=<JWT CuliNear> TEMPAT=<id tempat> bash scripts/bukti.sh
# Hasil disimpan ke bukti/*.log (tidak di-commit; salin yang perlu ke laporan).
set -u
BASE="${BASE:?isi BASE}"; TOKEN="${TOKEN:?isi TOKEN}"; TEMPAT="${TEMPAT:?isi TEMPAT}"
mkdir -p bukti
Q="tempat_id=$TEMPAT&origin_lat=-6.9024&origin_lng=107.6188&date=${TGL:-2026-12-11}&arrival_time=09:00&mode=motorcycle"
run() { # nama, perintah curl (tanpa kunci mitra apa pun)
  local n="$1"; shift
  { echo "# $(date -Iseconds)  $n"; echo "\$ curl $*" | sed "s/$TOKEN/<TOKEN>/g"; curl -s -i -m 25 "$@"; echo; } | tee "bukti/$n.log" >/dev/null
  echo "ok: bukti/$n.log"
}
run 01-health            "$BASE/health"
run 02-status-mitra      "$BASE/v1/status"
run 03-sukses-balita     -H "Authorization: Bearer $TOKEN" "$BASE/v1/rencana?$Q&persona=balita"
run 04-sukses-kursi-roda -H "Authorization: Bearer $TOKEN" "$BASE/v1/rencana?$Q&persona=kursi_roda,lansia"
run 05-tanpa-token-401   "$BASE/v1/rencana?$Q"
run 06-input-salah-400   -H "Authorization: Bearer $TOKEN" "$BASE/v1/rencana?tempat_id=$TEMPAT&origin_lat=999&origin_lng=107&date=2026-12-11&arrival_time=09:00"
run 07-cache-ulang       -H "Authorization: Bearer $TOKEN" "$BASE/v1/rencana?$Q&persona=balita"
echo "Untuk bukti mitra mati: jalankan layanan dengan BERANGKATPAS_URL=http://127.0.0.1:9 lalu ulangi 03, simpan sebagai 08-mitra-mati."
