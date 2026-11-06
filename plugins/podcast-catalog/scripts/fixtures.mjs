// Fictional feeds for the dev-vault:
//   pnpm --filter podcast-catalog fixtures
// The `.example` feeds of dev-vault/1 - Knowledge/Entertainment/Podcasts cannot be read
// over the network, so their recorded copies (fixtures/*.xml) are turned into the plugin's
// cache in dev-vault/.obsidian/plugins/podcast-catalog/cache/, with dates relative to today.
// Run it again to bring the suggestions back after the cache expires.
import esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(PLUGIN, '..', '..');
const CACHE = join(ROOT, 'dev-vault', '.obsidian', 'plugins', 'podcast-catalog', 'cache');

const outdir = mkdtempSync(join(tmpdir(), 'podcast-catalog-fixtures-'));
try {
	const outfile = join(outdir, 'fixtures-cache.mjs');
	await esbuild.build({
		entryPoints: [join(PLUGIN, 'scripts', 'fixtures-cache.ts')],
		outfile,
		bundle: true,
		platform: 'node',
		format: 'esm',
		target: 'node22',
		alias: { obsidian: join(ROOT, 'scripts', 'test-obsidian.mjs') },
		logLevel: 'warning',
	});
	const run = spawnSync(process.execPath, [outfile, join(PLUGIN, 'fixtures'), CACHE], { stdio: 'inherit' });
	process.exitCode = run.status ?? 1;
} finally {
	rmSync(outdir, { recursive: true, force: true });
}
