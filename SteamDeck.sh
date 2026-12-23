#!/bin/bash
set -eu
dir="$(cd -- "$(dirname -- "$0")" && pwd)"
url="file://$dir/index.html"
args=(--kiosk --no-first-run --autoplay-policy=no-user-gesture-required "--app=$url")
for app in com.google.Chrome org.chromium.Chromium; do
    if flatpak info "$app" >/dev/null 2>&1; then
        exec flatpak run --filesystem="$dir:ro" --filesystem=/run/udev:ro --device=all "$app" --user-data-dir="$HOME/.var/app/$app/config/too-close" "${args[@]}"
    fi
done
for app in google-chrome chromium chromium-browser; do
    if command -v "$app" >/dev/null; then
        exec "$app" --user-data-dir="$HOME/.config/too-close" "${args[@]}"
    fi
done
echo "Install Chrome or Chromium from Discover first." >&2
exit 1
