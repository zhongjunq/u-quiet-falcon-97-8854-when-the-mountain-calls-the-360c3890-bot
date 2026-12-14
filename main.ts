// When the Mountain Calls: The ASCII Roguelike — hand-in program (Node 22, stdlib only).
//
// The game itself is the static site under game/ (index.html plus ES modules in
// game/src/, no libraries, no network requests: it plays offline in desktop Chrome).
// This program copies game/ and screenshots/ from beside this file into /output
// (or $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json with
// buildDossier from the vendored make.fun game library, unchanged.
//
// Run locally:  node serve.ts            (then open http://localhost:8080)
// Hand in:      MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: only text_max_bytes shapes the dossier bytes; the rest refuse an
// entry the scorer would refuse anyway, so a local run fails loudly before submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`${name}/ is missing beside main.ts`);
  cpSync(from, join(outDir, name), { recursive: true });
}

// Copied files keep whatever modes the checkout had; normalise so the two grader
// runs write identical, readable output (0644 files, 0755 directories).
function normaliseModes(dir: string): void {
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) normaliseModes(path);
    else if (entry.isFile()) chmodSync(path, 0o644);
  }
}

// Preflight the two things a local run can catch before the gate does: the
// game entry page must exist, and screenshots must be 3-4 images within the
// 256 KiB cap (the first by name is the cover the judge sees large).
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images, need 3 or 4`);
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(outDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  normaliseModes(join(outDir, 'game'));
  normaliseModes(join(outDir, 'screenshots'));

  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    chmodSync(join(outDir, 'dossier.json'), 0o644);
    const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
    const gameFiles = readdirSync(join(outDir, 'game', 'src')).sort();
    console.log(`handed in: game/ (${gameFiles.length} source modules) + ${shots.length} screenshots (${shots.join(', ')}) + dossier.json (${statSync(join(outDir, 'dossier.json')).size} bytes)`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
