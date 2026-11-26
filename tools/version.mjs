// Single version source: VERSION (MAJOR.MINOR.PATCH) and STAGE ("beta", or empty for a release).
// `node tools/version.mjs` writes the version into every file that carries it;
// `node tools/version.mjs --check` fails if any of them is out of step (package.sh runs this).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f, d) => (existsSync(root + f) ? readFileSync(root + f, 'utf8').trim() : d);

export function current() {
  const version = read('VERSION');
  const stage = read('STAGE', '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`VERSION must be MAJOR.MINOR.PATCH, got "${version}"`);
  if (!/^[a-z0-9.]*$/.test(stage)) throw new Error(`STAGE must be empty or lower-case, got "${stage}"`);
  return { version, stage, label: stage ? `${version} ${stage}` : version };
}

export function expected() {
  const { version, stage } = current();
  const json = (f, edit, indent) => {
    const o = JSON.parse(readFileSync(root + f, 'utf8'));
    edit(o);
    return JSON.stringify(o, null, indent) + '\n';
  };
  return [
    { file: 'manifest.json', text: json('manifest.json', (m) => { m.version = version; }, 4) },
    { file: 'package.json', text: json('package.json', (p) => { p.version = version; }, 2) },
    { file: 'version.js', text: `// Generated from VERSION and STAGE by tools/version.mjs. Do not edit.\nglobalThis.PERCUSSIVE_MAINTENANCE = { version: '${version}', stage: '${stage}' };\n` },
  ];
}

export function check() {
  const stale = [];
  for (const { file, text } of expected()) {
    const have = existsSync(root + file) ? readFileSync(root + file, 'utf8') : '';
    if (file.endsWith('.json')) {
      if (JSON.parse(have || '{}').version !== current().version) stale.push(file);
    } else if (have !== text) stale.push(file);
  }
  return stale;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { label } = current();
  if (process.argv.includes('--check')) {
    const stale = check();
    if (stale.length) { console.error(`Out of step with VERSION ${label}: ${stale.join(', ')}. Run: node tools/version.mjs`); process.exit(1); }
    console.log(`Version ${label}: all files in step.`);
  } else {
    for (const { file, text } of expected()) writeFileSync(root + file, text);
    console.log(`Stamped ${label} into manifest.json, package.json, version.js`);
  }
}
