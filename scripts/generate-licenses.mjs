#!/usr/bin/env node
/**
 * Builds public/licenses.json (shown in Settings → Open source licenses) from the
 * production dependency tree plus the bundled assets that don't come from npm.
 * Runs before `vite` and `vite build` (see package.json); the output is gitignored.
 *
 * Usage: node scripts/generate-licenses.mjs
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'licenses.json');

/** Type-only or build-time packages that end up in no shipped file. */
const SKIP = [/^@types\//, /^typescript$/, /^csstype$/, /^undici-types$/, /^neurook-native$/];

const read = (p) => readFileSync(p, 'utf8');

const licenseText = (dir) => {
    const file = existsSync(dir) && readdirSync(dir).find(f => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f));
    return file ? read(join(dir, file)).trim() : null;
};

const repoUrl = (pkg) => {
    const r = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
    if (!r) return pkg.homepage ?? null;
    return r.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://').replace(/^github:/, 'https://github.com/');
};

// Production dependency tree (all levels), deduplicated by name@version
const tree = JSON.parse(execSync('npm ls --omit=dev --all --json --long', { cwd: ROOT, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
const found = new Map();
const walk = (deps) => {
    for (const [name, info] of Object.entries(deps ?? {})) {
        if (!info.path || SKIP.some(r => r.test(name))) { walk(info.dependencies); continue; }
        const key = `${name}@${info.version}`;
        if (!found.has(key)) {
            const pkg = JSON.parse(read(join(info.path, 'package.json')));
            const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? (pkg.licenses?.map(l => l.type).join(' OR ') || 'see text');
            const author = typeof pkg.author === 'string' ? pkg.author : pkg.author?.name;
            // A few packages ship no license file: state the license declared in package.json
            const text = licenseText(info.path) ?? `${name} is licensed under ${license}${author ? `, copyright ${author}` : ''} (license declared in its package.json).`;
            found.set(key, { name, version: info.version, license, url: repoUrl(pkg), text });
        }
        walk(info.dependencies);
    }
};
walk(tree.dependencies);

const GPL3 = read(join(ROOT, 'scripts', 'licenses', 'GPL-3.0.txt'));

/** Bundled code and data that don't come from npm. */
const assets = [
    {
        name: 'Stockfish 18 (stockfish.js, lite single-threaded build)',
        version: '18',
        license: 'GPL-3.0',
        url: 'https://github.com/nmrugg/stockfish.js',
        text: [
            'Stockfish.js 18 (c) 2026, Chess.com, LLC — https://github.com/nmrugg/stockfish.js',
            'Based on Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors — https://github.com/official-stockfish/Stockfish',
            'NNUE network by Linmiao Xu (linrock).',
            'Source code: https://github.com/official-stockfish/Stockfish and https://github.com/nmrugg/stockfish.js',
            '',
            GPL3,
        ].join('\n'),
    },
    {
        name: 'lichess-org/chess-openings',
        version: 'dataset',
        license: 'CC0-1.0',
        url: 'https://github.com/lichess-org/chess-openings',
        text: 'Opening names and lines from the lichess-org/chess-openings dataset, dedicated to the public domain under CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/).',
    },
    {
        name: 'Neurook sound effects (move, capture, notify)',
        version: 'original',
        license: 'CC0-1.0',
        url: 'https://github.com/ilGalghi/Neurook/blob/main/scripts/make-sounds.py',
        text: 'The sound effects in public/sounds/ are synthesized from scratch by scripts/make-sounds.py (no third-party samples) and dedicated to the public domain under CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/).',
    },
];

const packages = [...assets, ...[...found.values()].sort((a, b) => a.name.localeCompare(b.name))];

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({
    app: { name: 'Neurook', license: 'AGPL-3.0-only', url: 'https://github.com/ilGalghi/Neurook', text: read(join(ROOT, 'LICENSE')).trim() },
    packages,
}));
console.log(`licenses.json: ${packages.length} entries`);
