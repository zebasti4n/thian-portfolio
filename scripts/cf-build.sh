set -euo pipefail
echo "CF_PAGES=$CF_PAGES"
if [ "${CF_PAGES:-}" = "1" ] && [ -d "app/api" ]; then
  echo "��� CF_PAGES detectado → deshabilitando temporalmente app/api"
  mv app/api app/.api_disabled_cf
fi

# Proxy /api/* (si no existe _redirects, créalo aquí)
if [ ! -f "public/_redirects" ]; then
  mkdir -p public
  printf "/api/*  https://api-staging.mt-agencia.com/:splat  200\n" > public/_redirects
fi

# build con next-on-pages
npx @cloudflare/next-on-pages@latest
