#!/bin/sh
set -eu

# Resolve backend origin:
# 1. Explicit BACKEND_ORIGIN env var (e.g., http://backend:8080 or https://api.example.com)
# 2. Derived from REACT_APP_API_BASE_URL when set to an http(s) URL (auto-works on Railway!)
# 3. Default Docker Compose service name
if [ -n "${BACKEND_ORIGIN:-}" ]; then
  ORIGIN="${BACKEND_ORIGIN%/}"
elif [ -n "${REACT_APP_API_BASE_URL:-}" ] && echo "$REACT_APP_API_BASE_URL" | grep -qE '^https?://'; then
  ORIGIN="$(echo "$REACT_APP_API_BASE_URL" | sed -E 's#/api/?$##' | sed -E 's#/$##')"
else
  ORIGIN="http://backend:8080"
fi

# Set first-party SameSite=Lax flags; enforce Secure only when upstream uses HTTPS
if echo "$ORIGIN" | grep -qE '^https://'; then
  COOKIE_FLAGS="HttpOnly Secure SameSite=Lax"
  FWD_PROTO="https"
else
  COOKIE_FLAGS="HttpOnly SameSite=Lax"
  FWD_PROTO="\$scheme"
fi

export BACKEND_ORIGIN="$ORIGIN"
export COOKIE_FLAGS="$COOKIE_FLAGS"
export forwarded_proto="$FWD_PROTO"

envsubst '${BACKEND_ORIGIN} ${COOKIE_FLAGS} ${forwarded_proto}' \
  < /etc/nginx/slotsync.conf.template \
  > /etc/nginx/conf.d/default.conf

echo "[slotsync-nginx] Proxying /api/ -> ${BACKEND_ORIGIN}/api/ (cookie flags: ${COOKIE_FLAGS})"
