set -eu
node --check app.js
node --check aviation.js
node --check map.js
node --check sw.js
node test.mjs
mkdir -p dist
cp *.woff2 *.png *.webp *.jpg *.svg *.js *.txt *.html *.css *.webmanifest air.json dist/
mkdir -p dist/release
version=$(cat dist/*.* | sha256sum | cut -c1-16)
printf 'self.aerionRevision = "%s";\n' "$version" > dist/release/version.js
node --check dist/release/version.js
