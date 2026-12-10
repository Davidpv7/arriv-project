#!/usr/bin/env bash
# Publish a JS-only fix over the air to everyone on the production channel.
#
#   npm run update:production -- "Fix crash when opening an empty chat"
#
# Why a script and not a bare `eas update`: the local .env points at local Supabase
# (127.0.0.1). This bundles with the EAS "production" environment, checks the bundle
# really talks to hosted Supabase, and only then publishes it. Native changes (new
# native package, permissions, app.json plugins, SDK upgrade) can't ship this way:
# they need a store build with a new version. See store/README.md → "Shipping fixes".
set -euo pipefail

MESSAGE="${1:-}"
if [[ -z "$MESSAGE" ]]; then
  echo "Usage: npm run update:production -- \"What this update fixes\"" >&2
  exit 1
fi

# Publish only what's merged: clean tree, on main, level with origin/main.
if [[ -n "$(git status --porcelain)" ]]; then
  echo "✋ Uncommitted changes. Commit or stash them first." >&2
  exit 1
fi
if [[ "$(git branch --show-current)" != "main" ]]; then
  echo "✋ Switch to main first (git checkout main && git pull)." >&2
  exit 1
fi
git fetch -q origin main
if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]]; then
  echo "✋ main isn't level with origin/main. Run git pull (or push) first." >&2
  exit 1
fi

OUT=dist-update
rm -rf "$OUT"
echo "→ Bundling iOS + Android with the EAS production environment…"
npx eas-cli env:exec production \
  "npx expo export --platform ios --platform android --source-maps external --output-dir $OUT" \
  --non-interactive

for platform in ios android; do
  bundle=$(find "$OUT/_expo/static/js/$platform" -name '*.hbc' -o -name '*.js' | head -1)
  if [[ -z "$bundle" ]]; then
    echo "✋ No $platform bundle found in $OUT." >&2
    exit 1
  fi
  if grep -aq '127\.0\.0\.1:54321' "$bundle"; then
    echo "✋ The $platform bundle points at local Supabase. Not publishing." >&2
    exit 1
  fi
  if ! grep -aqE 'https://[a-z0-9]+\.supabase\.co' "$bundle"; then
    echo "✋ The $platform bundle has no hosted Supabase URL. Not publishing." >&2
    exit 1
  fi
  if ! grep -aq 'ingest\.de\.sentry\.io' "$bundle"; then
    echo "✋ The $platform bundle has no Sentry DSN, so crash reports would stop. Not publishing." >&2
    exit 1
  fi
done
echo "✓ Bundles point at hosted Supabase and send crash reports."

npx eas-cli update \
  --channel production \
  --environment production \
  --platform all \
  --skip-bundler \
  --input-dir "$OUT" \
  --message "$MESSAGE" \
  --non-interactive

# Crash reports from this update show our code, not the minified bundle.
npx eas-cli env:exec production "npx sentry-expo-upload-sourcemaps $OUT" --non-interactive \
  || echo "⚠️  Published, but the source maps weren't uploaded: crash reports will be hard to read." >&2

rm -rf "$OUT"
echo "✓ Published. Users get it the next time they fully reopen Arriv."
