// Sky Courier — the hand-in program.
// Node 22 standard library only. Copies game/ and screenshots/ into the
// output directory and writes dossier.json there with the kit's buildDossier.

import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's caps: the dossier text, the screenshots, and the game tree.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one directory tree into the output, replacing any older copy. */
async function copyTree(name) {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  await rm(to, { recursive: true, force: true });
  await cp(from, to, { recursive: true });
  const entries = await readdir(to, { recursive: true });
  console.log(`copied ${name}/ (${entries.length} entries)`);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  await copyTree('game');
  await copyTree('screenshots');
  let dossier;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (e) {
    if (e instanceof DossierError) {
      console.error(`dossier refused: ${e.message} (limit: ${e.limit ?? 'input'})`);
      process.exit(1);
    }
    throw e;
  }
  await writeFile(join(outDir, 'dossier.json'), dossier);
  const sha = createHash('sha256').update(dossier).digest('hex');
  console.log(`wrote dossier.json (${dossier.length} bytes, sha256 ${sha})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
