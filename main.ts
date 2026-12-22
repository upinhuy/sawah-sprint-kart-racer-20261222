// Sawah Sprint — Balapan Kart Kampung: the entry program (Node 22, standard
// library only). The game is this directory's game/ folder, plain static
// files a desktop browser loads offline (game/index.html and its ES modules,
// no library, no network request). This program copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with
  // the cap it is over, and exit 1. The grader keeps a run's output from you,
  // so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of `dir`, one line each, where
 * buildDossier itself stops at the first: a cap with the path over it and
 * what was measured, or another rule a file breaks. It reads only directory
 * listings and each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const countEntries = (path: string): { entries: number; bytes: number; badPaths: string[]; links: string[] } => {
    let entries = 0;
    let bytes = 0;
    const badPaths: string[] = [];
    const links: string[] = [];
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? path : join(path, rel), { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel === '' ? '' : rel + '/'} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const p = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(p) > 1000) badPaths.push(p);
        entries += 1;
        const st = lstatSync(join(path, p));
        if (st.isDirectory()) stack.push(p);
        else if (st.isFile()) bytes += st.size;
        else links.push(p);
      }
    }
    return { entries, bytes, badPaths, links };
  };
  try {
    const st = lstatSync(gameDir);
    if (!st.isDirectory()) found.push('dossier: game/ is missing or not a directory');
    else {
      const { entries, bytes, badPaths, links } = countEntries(gameDir);
      for (const p of badPaths.slice(0, 5)) found.push(`dossier cap: game/${p} is a path over 1000 bytes`);
      for (const p of links.slice(0, 5)) found.push(`dossier: game/${p} is a symbolic link or special file (game/ holds plain files and directories only)`);
      if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
      if (bytes > 50331648) found.push(`dossier cap: game/'s files come to ${bytes} bytes (max 50331648)`);
      try {
        const index = lstatSync(join(gameDir, 'index.html'));
        if (!index.isFile()) found.push('dossier: game/index.html is not a regular file');
        else if (index.size > 1048576) found.push(`dossier cap: game/index.html is ${index.size} bytes (max 1048576)`);
      } catch {
        found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
      }
    }
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const st = lstatSync(shotsDir);
    if (!st.isDirectory()) found.push('dossier: screenshots/ is missing or not a directory');
    else {
      const shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
      if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
      if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      for (const name of shots) {
        if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
          found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
        }
        const p = join(shotsDir, name);
        const bytes = lstatSync(p).size;
        if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
        const head = Buffer.alloc(8);
        const fd = openSync(p, 'r');
        try {
          readSync(fd, head, 0, 8, 0);
        } finally {
          closeSync(fd);
        }
        if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
          found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
        }
      }
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function refusalReport(dir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still follow.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
