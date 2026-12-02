// RAPID RUSH — hand-in for make.fun's best arcade game.
// Runs on Node 22 with the standard library only: copy the game and its
// screenshots to the output directory, then write dossier.json with the kit's
// buildDossier, which turns the source files and screenshots into the text the
// judge reads. No network, no build step.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Grader:   node main.ts            (writes /output)

import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's limits for game/, screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const must = (path: string, label: string): void => {
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Error(`missing ${label} at ${path}: run from the entry's root with its game/ and screenshots/ beside it`);
  }
};

const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
must(join(gameDir, 'index.html'), 'the game page');
must(join(shotsDir, '1-rapid.jpg'), 'the cover screenshot');

// A clean output tree keeps a stale file from an earlier run out of the entry.
for (const part of ['game', 'screenshots']) {
  rmSync(join(outputDir, part), { recursive: true, force: true });
}
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const bytes = Buffer.byteLength(dossier, 'utf8');
  console.log(`RAPID RUSH is in ${outputDir}: game/, screenshots/ and dossier.json (${bytes.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: the kit refused this entry:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
