#!/usr/bin/env bash
# Uji end-to-end fitur petisi lewat browser (Playwright).
#
# Playwright BUKAN dependency proyek — hanya ada di cache npx, jadi skripnya
# disalin ke direktori cache itu supaya Node bisa me-resolve modulnya
# (lihat juga scripts/pw-payment-sim.sh yang memakai pola sama).
#
# Butuh dev server jalan:  npm run dev
#
#   APP_URL   alamat aplikasi (default http://localhost:3000)
#   HEADED=1  tampilkan browser
#   KEEP=1    jangan hapus data uji setelah selesai
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Kredensial admin diambil dari .env (uji ini memakai akun admin sungguhan
# untuk menyetujui / menolak petisi).
if [ -f "$ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$ROOT/.env"
  set +a
fi

if [ -z "${ADMIN_EMAIL:-}" ] || [ -z "${ADMIN_PASSWORD:-}" ]; then
  echo "ADMIN_EMAIL / ADMIN_PASSWORD tidak ada di .env" >&2
  exit 1
fi

APP_URL="${APP_URL:-http://localhost:3000}"

if ! curl -sf -o /dev/null "$APP_URL/petitions"; then
  echo "Dev server tidak merespons di $APP_URL — jalankan 'npm run dev' dulu." >&2
  exit 1
fi

# Pilih instalasi Playwright yang browser-nya memang terpasang: cache npx
# bisa berisi beberapa versi, dan versi yang salah akan gagal dengan
# "Executable doesn't exist".
PW=""
for dir in "$HOME"/.npm/_npx/*/; do
  [ -d "$dir/node_modules/playwright" ] || continue
  if (cd "$dir" && node -e "require('playwright')" >/dev/null 2>&1); then
    if (cd "$dir" && node -e "
      const { chromium } = require('playwright');
      process.exit(require('node:fs').existsSync(chromium.executablePath()) ? 0 : 1);
    " >/dev/null 2>&1); then
      PW="$dir"
      break
    fi
    [ -z "$PW" ] && PW="$dir"
  fi
done

if [ -z "$PW" ]; then
  echo "Playwright tidak ditemukan di cache npx. Jalankan: npx playwright@latest --version" >&2
  exit 1
fi

# Pastikan browser-nya ada untuk versi Playwright yang dipilih.
if ! (cd "$PW" && node -e "
  const { chromium } = require('playwright');
  process.exit(require('node:fs').existsSync(chromium.executablePath()) ? 0 : 1);
" >/dev/null 2>&1); then
  echo "Mengunduh chromium-headless-shell untuk Playwright di $PW …"
  (cd "$PW" && node node_modules/playwright-core/cli.js install chromium-headless-shell)
fi

cp "$ROOT/scripts/pw-petition-e2e.mjs" "$PW/pw-petition-e2e.mjs"

set +e
(cd "$PW" && APP_URL="$APP_URL" ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  SHOTS="${SHOTS:-/tmp/pitaloka-assets/petisi}" HEADED="${HEADED:-0}" \
  node pw-petition-e2e.mjs "$@")
STATUS=$?
set -e

rm -f "$PW/pw-petition-e2e.mjs"

if [ "${KEEP:-0}" != "1" ]; then
  echo
  npx tsx "$ROOT/scripts/petition-e2e-cleanup.ts"
fi

exit $STATUS
