#!/bin/bash
# Build web version into docs/ (GitHub Pages) from the same www assets.
set -e
cd "$(dirname "$0")"
rm -rf docs
mkdir -p docs
cp -R app/src/main/assets/www/. docs/
touch docs/.nojekyll
echo "WEB_BUILD_OK $(find docs -type f | wc -l) files"
