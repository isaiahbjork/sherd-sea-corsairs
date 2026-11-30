// Hands the pirate game in (Node 22, standard library only, no network).
// It copies game/ and screenshots/ from this repository to the output directory and writes
// dossier.json there with the kit's own library, vendor/makefun-game.ts, left unchanged.
//
//   play it:     node serve.ts            (then open http://localhost:8080)
//   hand it in:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's own caps: only text_max_bytes shapes the dossier's bytes, the rest refuse what the gate would. */
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copies one of the entry's two folders into the output directory, replacing what a previous run left. */
function handInFolder(name: 'game' | 'screenshots'): void {
  const from = join(repository, name);
  const to = join(output, name);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(output, { recursive: true });
handInFolder('game');
handInFolder('screenshots');

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, gateCaps));
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error(`dossier refused: ${problem.message}`);
  process.exitCode = 1;
}
