#!/usr/bin/env bash
# Builds the site and puts it on the gh-pages branch, which GitHub Pages serves.
set -euo pipefail
cd "$(dirname "$0")/.."
remote=$(git remote get-url origin)
sha=$(git rev-parse --short HEAD) name=$(git log -1 --format=%an) mail=$(git log -1 --format=%ae)
npx vite build
touch dist/.nojekyll
rm -rf dist/.git
git -C dist init -q -b gh-pages
git -C dist add -A
git -C dist -c user.name="$name" -c user.email="$mail" commit -q -m "Site built from $sha"
git -C dist push -f "$remote" gh-pages
rm -rf dist/.git
