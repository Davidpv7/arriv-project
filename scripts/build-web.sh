#!/usr/bin/env bash
# Build the web app (Vercel runs this). Source maps go to Sentry so a crash report shows
# our code and not the minified bundle, then they're removed so they aren't served.
# Without SENTRY_AUTH_TOKEN (previews, forks) the app still builds; reports are just harder to read.
set -euo pipefail

OUT=dist
npx expo export --platform web --source-maps external --output-dir "$OUT"

if [[ -n "${SENTRY_AUTH_TOKEN:-}" ]]; then
  npx sentry-expo-upload-sourcemaps "$OUT" || echo "⚠️  Source maps not uploaded. The build continues."
else
  echo "No SENTRY_AUTH_TOKEN: source maps not uploaded."
fi
find "$OUT" -name '*.map' -delete
