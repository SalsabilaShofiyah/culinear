#!/bin/sh
# Buat/ubah akun admin dari variabel .env, lalu jalankan PocketBase.
# Skema dan data uji dipasang otomatis dari /pb_migrations.
if [ -n "$PB_ADMIN_EMAIL" ] && [ -n "$PB_ADMIN_PASSWORD" ]; then
  pocketbase superuser upsert "$PB_ADMIN_EMAIL" "$PB_ADMIN_PASSWORD" \
    --dir=/pb_data --migrationsDir=/pb_migrations
fi
exec pocketbase serve --http=0.0.0.0:8090 --dir=/pb_data --migrationsDir=/pb_migrations
