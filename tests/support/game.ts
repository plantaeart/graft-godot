// A small Godot game on disk for tests, and `afe.files` over a folder the way AFE serves it (list, read, url; 404 for a missing path).
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** A 1x1 PNG. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
const CRATE = '/tmp/spike/game/crate.glb';

/** Writes `files` (relative path -> content) under `dir`; `age` is each file's mtime in seconds since 2026-01-01 (default 100). */
export function write(dir: string, files: Record<string, string | Buffer>, age: Record<string, number> = {}) {
	for (const [rel, content] of Object.entries(files)) {
		const path = join(dir, rel);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, content);
		const t = new Date(Date.UTC(2026, 0, 1) + (age[rel] ?? 100) * 1000);
		utimesSync(path, t, t);
	}
}

/** A game folder `<root>/<name>` with one asset of each group; hero's spec is newer than its sheet, coin's is older. */
export function makeGame(root: string, name = 'jump') {
	const crate = existsSync(CRATE) ? readFileSync(CRATE) : Buffer.from('glTF');
	write(
		join(root, name),
		{
			'project.godot': 'config_version=5\n',
			'assets/sprites/hero_idle.png': PNG,
			'assets/sprites/hero_idle.png.import': '[remap]',
			'assets/tiles/ground.png': PNG,
			'assets/audio/sfx/coin.wav': 'RIFF',
			'assets/audio/music/theme.wav': 'RIFF',
			'assets/models/crate.glb': crate,
			'assets/source/hero.json': '{"palette": {"k": "#000000"}}',
			'assets/source/coin.sfx.json': '{"preset": "pickupCoin", "seed": 3}'
		},
		{ 'assets/source/hero.json': 500, 'assets/source/coin.sfx.json': 10 }
	);
}

/** Pictures of the game below its `test-results/` (path -> age, as `write`), next to files that are not pictures. */
export function addShots(root: string, name: string, shots: Record<string, number>) {
	const at = (rel: string) => `test-results/${rel}`;
	const files = Object.fromEntries(Object.keys(shots).map((rel) => [at(rel), PNG]));
	const ages = Object.fromEntries(Object.entries(shots).map(([rel, age]) => [at(rel), age]));
	write(join(root, name), { [at('.gitignore')]: '*', [at('report.xml')]: '<x/>', ...files }, ages);
}

export const tempRoot = () => mkdtempSync(join(tmpdir(), 'godot-assets-'));

class HttpError extends Error {
	status: number;
	constructor(status: number) {
		super(`Request failed (${status})`);
		this.status = status;
	}
}

/** `afe.files` for the given root ids -> folders. `fail` makes a call reject with that status; `names` gives a root its `folder` and `paths` its `path` (an older AFE has none). */
export function filesOver(folders: Record<string, string>, labels: Record<string, string> = {}, fail: { status?: number } = {}, names: Record<string, string> = {}, paths: Record<string, string> = {}) {
	const at = (root: string, path: string) => {
		if (fail.status) throw new HttpError(fail.status);
		if (!(root in folders)) throw new HttpError(404);
		return join(folders[root], path);
	};
	return {
		roots: async () => [
			{ id: 'own', label: 'Own', mode: 'read-write' },
			...Object.keys(folders).map((id) => ({ id, label: labels[id] ?? id, mode: 'read', ...(names[id] ? { folder: names[id] } : {}), ...(paths[id] ? { path: paths[id] } : {}) }))
		],
		list: async (root: string, path: string) => {
			const dir = at(root, path);
			if (!existsSync(dir)) throw new HttpError(404);
			return readdirSync(dir).map((name) => {
				const s = statSync(join(dir, name));
				return { name, kind: s.isDirectory() ? 'folder' : 'file', size: s.size, mtime: s.mtimeMs };
			});
		},
		read: async (root: string, path: string) => {
			const file = at(root, path);
			if (!existsSync(file)) throw new HttpError(404);
			return readFileSync(file, 'utf8');
		},
		url: (root: string, path: string) => `/files/${root}/${path}`,
		write: async () => void (() => { throw new HttpError(403); })(),
		remove: async () => void (() => { throw new HttpError(403); })()
	};
}
