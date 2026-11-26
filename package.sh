#!/bin/sh
# Percussive Maintenance release packaging (EventField Audio). Run on the Mac: `npm run release`.
#
# Checks versions, runs the tests, packs the Add On with ua-builder and writes
# dist/releases/VERSION/:
#   Percussive Maintenance VERSION STAGE macOS.zip (+ .sha256)   the download
#   Percussive Maintenance VERSION STAGE/                        the same contents, unzipped
#   release.json                                                 version, source, per-file SHA-256
# dist/latest points to the newest release. Existing releases are never overwritten.
set -eu
cd "$(dirname "$0")"
ROOT=$(pwd)

VERSION=$(tr -d '[:space:]' < VERSION)
STAGE=$( [ -f STAGE ] && tr -d '[:space:]' < STAGE || true)
LABEL="$VERSION${STAGE:+ $STAGE}"
NAME="Percussive Maintenance $LABEL"
REL="dist/releases/$VERSION"
PKG="$REL/$NAME"
ZIP="$REL/$NAME macOS.zip"
step() { printf '\n== %s\n' "$*"; }

step "Percussive Maintenance $LABEL"
[ -e "$REL" ] && { echo "$REL already exists. Releases are never overwritten: bump VERSION for a new one." >&2; exit 1; }
node tools/version.mjs --check

SOURCE="not under Git"
if git rev-parse --git-dir >/dev/null 2>&1; then
  SOURCE="$(git rev-parse HEAD)$(git describe --tags --exact-match 2>/dev/null | sed 's/^/ /')"
  [ -n "$(git status --porcelain)" ] && { SOURCE="$SOURCE (uncommitted changes)"; echo "Warning: uncommitted changes." >&2; }
fi

step "Sprites"
HAVE=$(node -e "
const fs=require('fs');globalThis.document=undefined;require('./sprites.js');
const n=globalThis.PMSprites.NAMES;const have=n.filter(x=>fs.existsSync('assets/sprites/'+x+'.png'));
console.log(have.length+' of '+n.length+' sprites are real art; the rest use the built-in stand-ins.');
const miss=n.filter(x=>!have.includes(x));if(miss.length)console.log('Missing: '+miss.join(', '));")
echo "$HAVE"

step "Tests"
npm test

step "Add On (ua-builder pack)"
MARK=$(mktemp); sleep 1
npx ua-builder pack
ADDON=$(find "$ROOT" "$ROOT/../$(basename "$ROOT")-release" -name '*.lunaaddon' -newer "$MARK" \
  -not -path '*/node_modules/*' -not -path '*/dist/*' 2>/dev/null | head -1)
rm -f "$MARK"
[ -n "$ADDON" ] || { echo "ua-builder pack finished but I can't find the new .lunaaddon; look for it and copy it to $PKG by hand." >&2; exit 1; }
echo "Packed: $ADDON"
LIST=$(unzip -Z1 "$ADDON")
for f in manifest.json index.html main.js game.js sprites.js soundscape.js outputs.js version.js vendor/luna.global.js assets/EventFieldLogo.png; do
  echo "$LIST" | grep -q "/$f\$" || { echo "The .lunaaddon is missing $f" >&2; exit 1; }
done
for f in assets/sprites/*.png; do
  [ -f "$f" ] || continue
  echo "$LIST" | grep -q "/$f\$" || echo "Warning: the .lunaaddon doesn't include $f"
done
EXTRA=$(echo "$LIST" | grep -E '/(tests|tools|docs|dist|build|_to_delete|node_modules)/|/(package(-lock)?\.json|README\.md|package\.sh|VERSION|STAGE)$' || true)
[ -z "$EXTRA" ] || { echo "Warning: the .lunaaddon also contains development files:"; echo "$EXTRA"; }
unzip -p "$ADDON" '*/manifest.json' | grep -q "\"version\": \"$VERSION\"" || { echo "The packed manifest isn't version $VERSION" >&2; exit 1; }

step "Assemble $PKG"
mkdir -p "$PKG"
cp "$ADDON" "$PKG/Percussive Maintenance.lunaaddon"
cp CHANGELOG.md "$PKG/Changelog.md"
MIN_LUNA=$(node -p "require('./manifest.json').min_luna_version")
sed -e "s/{{LABEL}}/$LABEL/g" -e "s/{{MIN_LUNA}}/$MIN_LUNA/g" -e "s/{{DATE}}/$(date -u +%Y-%m-%d)/g" -e "s/{{YEAR}}/$(date -u +%Y)/g" \
  docs/ReadMe.html.in > "$PKG/Read Me.html"
xattr -cr "$PKG" 2>/dev/null || true

step "Zip"
( cd "$REL" && ditto -c -k --keepParent --norsrc "$NAME" "$NAME macOS.zip" )
( cd "$REL" && shasum -a 256 "$NAME macOS.zip" > "$NAME macOS.zip.sha256" )

node - "$PKG" "$REL/release.json" "$VERSION" "$STAGE" "$SOURCE" "$ZIP" <<'JS'
const [pkg, out, version, stage, source, zip] = process.argv.slice(2);
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = {};
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
  const p = path.join(d, e.name); e.isDirectory() ? walk(p) : (files[path.relative(pkg, p)] = sha(p)); } })(pkg);
fs.writeFileSync(out, JSON.stringify({ product: 'Percussive Maintenance', manufacturer: 'EventField Audio', version, stage,
  addOnId: require(path.resolve('manifest.json')).id, source, packagedAtUTC: new Date().toISOString(),
  zip: { file: path.basename(zip), sha256: sha(zip) }, sha256: files }, null, 2) + '\n');
JS

ln -sfn "releases/$VERSION" dist/latest
step "Done"
echo "Download: $ZIP"
cat "$ZIP.sha256"
