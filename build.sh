set -eu
node --check app.js
node --check map.js
node --check sw.js
node test.mjs
mkdir -p dist
cp *.png *.webp *.jpg *.svg *.js *.txt *.html *.css *.webmanifest air.json dist/
version=$(cat dist/* | sha256sum | cut -c1-16)
sed -i "s/BUILD_ID/$version/" dist/sw.js
