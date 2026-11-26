# Versioning and releases

`VERSION` (MAJOR.MINOR.PATCH) is the single product-version source; `STAGE` holds `beta` for
beta builds and is empty for a release. `node tools/version.mjs` (`npm run stamp`) writes them
into `manifest.json`, `package.json` and `version.js` (shown on the title screen). `npm test`
fails if any of these is out of step. Never change the Add On id
(`com.eventfieldaudio.percussivemaintenance.luna`).

## Release checklist

1. Update `VERSION` (and `STAGE`), then `npm run stamp`. Update `CHANGELOG.md` and
   `docs/ReadMe.html.in` as needed.
2. `npm test`, then play it in LUNA (a full boss wave, pause on LUNA playback, sound on/off).
3. If the project is under Git, commit and tag `vMAJOR.MINOR.PATCH`.
4. `npm run release` (`sh package.sh`): checks versions, runs the tests, packs the Add On and
   writes `dist/releases/VERSION/Percussive Maintenance VERSION STAGE macOS.zip` with a SHA-256
   file and `release.json`. Existing releases are never overwritten.
