// Pure helpers for the Game assets module: what a game is, which files are assets, which spec made one.
// The scripts of the afe-godot-art skill use `sourceNames` too: node runs this file as it is.
// Paths are relative to a root (a granted folder or the chat's project) and use `/`.

import { hashText, parseRecord, RECORD_NAME } from './record.ts';

/** One entry of `afe.files.list`. */
export type Entry = { name: string; kind: string; size: number; mtime: number };
export type List = (path: string) => Promise<Entry[]>;
/** `afe.files.read` on a root: the text of a file. */
export type Read = (path: string) => Promise<string>;

export type Kind = 'image' | 'audio' | 'model' | 'text' | 'other';

const KINDS: Record<string, Kind> = {
	png: 'image', webp: 'image', jpg: 'image', jpeg: 'image', svg: 'image',
	wav: 'audio', ogg: 'audio', mp3: 'audio',
	glb: 'model', gltf: 'model',
	json: 'text', txt: 'text', md: 'text'
};

/** The kind AFE's MediaView draws, from the extension. */
export function kindOf(name: string): Kind {
	const dot = name.lastIndexOf('.');
	return (dot < 0 ? undefined : KINDS[name.slice(dot + 1).toLowerCase()]) ?? 'other';
}

export const join = (...parts: string[]) => parts.filter(Boolean).join('/');
export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const stemOf = (name: string) => (name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name);

export type GroupId = 'sprites' | 'tiles' | 'sfx' | 'music' | 'models';
export const GROUPS: { id: GroupId; dir: string; kind: Kind }[] = [
	{ id: 'sprites', dir: 'assets/sprites', kind: 'image' },
	{ id: 'tiles', dir: 'assets/tiles', kind: 'image' },
	{ id: 'sfx', dir: 'assets/audio/sfx', kind: 'audio' },
	{ id: 'music', dir: 'assets/audio/music', kind: 'audio' },
	{ id: 'models', dir: 'assets/models', kind: 'model' }
];
export const SOURCE_DIR = 'assets/source';

export type Limits = { depth: number; limit: number };
export const ASSET_LIMITS: Limits = { depth: 3, limit: 300 };
export const GAME_LIMITS: Limits = { depth: 2, limit: 60 };

const sorted = (entries: Entry[]) => [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

export type Found = { path: string; name: string; size: number; mtime: number };

/** The files below `dir` (folders first-in-name-order, `depth` levels, at most `limit` files); `truncated` when something was left out. */
export async function walk(list: List, dir: string, { depth, limit }: Limits): Promise<{ files: Found[]; truncated: boolean }> {
	const files: Found[] = [];
	let truncated = false;
	async function visit(path: string, left: number) {
		for (const e of sorted(await list(path))) {
			if (e.name.startsWith('.')) continue;
			const full = join(path, e.name);
			if (e.kind === 'folder') {
				if (left > 0) await visit(full, left - 1);
				else truncated = true;
			} else if (files.length < limit) files.push({ path: full, name: e.name, size: e.size, mtime: e.mtime });
			else truncated = true;
		}
	}
	await visit(dir, depth - 1);
	return { files, truncated };
}

/** The Godot games at or below the root: folders with a `project.godot`, `''` for the root itself. A game is not searched further. */
export async function findGames(list: List, { depth, limit }: Limits = GAME_LIMITS): Promise<{ games: string[]; truncated: boolean }> {
	const games: string[] = [];
	let truncated = false;
	async function visit(path: string, left: number) {
		const entries = sorted(await list(path));
		if (entries.some((e) => e.kind === 'file' && e.name === 'project.godot')) {
			if (games.length < limit) games.push(path);
			else truncated = true;
			return;
		}
		if (left === 0) return;
		for (const e of entries) {
			if (e.kind !== 'folder' || e.name.startsWith('.') || e.name === 'addons') continue;
			await visit(join(path, e.name), left - 1);
		}
	}
	await visit('', depth);
	return { games, truncated };
}

export type Source = { path: string; mtime: number };
export type Asset = {
	path: string;
	name: string;
	group: GroupId | null;
	kind: Kind;
	size: number;
	mtime: number;
	/** The spec that made it, when `assets/source/` has one. */
	source: Source | null;
	/** The spec changed since it made the file: by content with a record (`applyRecord`), else by date. */
	stale: boolean;
};

/** The spec file names that can have made the asset `name` of `group` (best match first). */
export function sourceNames(group: GroupId | null, name: string): string[] {
	const stem = stemOf(name);
	switch (group) {
		case 'sprites': {
			// art.sh writes `<spec>_<animation>.png`: the spec name is a prefix up to an underscore.
			const prefixes: string[] = [];
			for (let i = stem.lastIndexOf('_'); i > 0; i = stem.lastIndexOf('_', i - 1)) prefixes.push(stem.slice(0, i));
			return [`${stem}.json`, ...prefixes.map((p) => `${p}.json`)];
		}
		case 'tiles': return [`${stem}.tileset.json`, `${stem}.json`];
		case 'sfx': return [`${stem}.sfx.json`];
		case 'music': return [`${stem}.music.json`];
		case 'models': return [`${stem}.model.json`];
		default: return [`${stem}.json`];
	}
}

/** `sources`: file name in `assets/source/` -> mtime. */
export function makeAsset(game: string, group: GroupId | null, found: Found, sources: Map<string, number>): Asset {
	const name = sourceNames(group, found.name).find((n) => sources.has(n));
	const source = name === undefined ? null : { path: join(game, SOURCE_DIR, name), mtime: sources.get(name)! };
	return { ...found, group, kind: kindOf(found.name), source, stale: source !== null && source.mtime > found.mtime };
}

/** Which group a path inside `game` belongs to (by folder), or null. */
export function groupOf(game: string, path: string): GroupId | null {
	const rel = game && path.startsWith(`${game}/`) ? path.slice(game.length + 1) : path;
	return GROUPS.find((g) => rel.startsWith(`${g.dir}/`))?.id ?? null;
}

/** The game folder a path lies in: what comes before `assets/`, `''` when the path starts with it, null when it is no asset path. */
export function gameOf(path: string): string | null {
	if (path.startsWith('assets/')) return '';
	const at = path.indexOf('/assets/');
	return at < 0 ? null : path.slice(0, at);
}

async function sourcesOf(list: List, game: string): Promise<Map<string, number>> {
	try {
		return new Map((await list(join(game, SOURCE_DIR))).filter((e) => e.kind === 'file').map((e) => [e.name, e.mtime]));
	} catch {
		return new Map(); // a game with no assets/source folder has no specs
	}
}

/** Corrects `stale` (the date rule) for the assets whose spec the game's record holds. A record or a spec that cannot be read changes nothing. */
async function applyRecord(assets: Asset[], sources: Map<string, number>, game: string, read: Read): Promise<void> {
	if (!sources.has(RECORD_NAME) || !assets.some((a) => a.source)) return;
	const record = parseRecord(await read(join(game, SOURCE_DIR, RECORD_NAME)).catch(() => ''));
	if (!record) return;
	const hashes = new Map<string, Promise<string | null>>();
	await Promise.all(
		assets.map(async (asset) => {
			const made = asset.source && record[basename(asset.source.path)];
			if (!asset.source || !made) return;
			const { path } = asset.source;
			if (!hashes.has(path)) hashes.set(path, read(path).then(hashText, () => null));
			const hash = await hashes.get(path);
			if (hash) asset.stale = hash !== made.spec;
		})
	);
}

const wanted = (kind: Kind, name: string) => kindOf(name) === kind;

export type Loaded = { groups: { id: GroupId; assets: Asset[] }[]; truncated: boolean };

/** Every asset of a game, by group (empty groups left out), with its source spec. */
export async function loadAssets(list: List, game: string, read: Read): Promise<Loaded> {
	const sources = await sourcesOf(list, game);
	const groups: Loaded['groups'] = [];
	let truncated = false;
	for (const g of GROUPS) {
		let found;
		try {
			found = await walk(list, join(game, g.dir), ASSET_LIMITS);
		} catch (err) {
			if (statusOf(err) === '404') continue; // the game has no such folder yet
			throw err;
		}
		truncated ||= found.truncated;
		const assets = found.files.filter((f) => wanted(g.kind, f.name)).map((f) => makeAsset(game, g.id, f, sources));
		if (assets.length) groups.push({ id: g.id, assets });
	}
	await applyRecord(groups.flatMap((g) => g.assets), sources, game, read);
	return { groups, truncated };
}

export const countAssets = (l: Loaded) => l.groups.reduce((n, g) => n + g.assets.length, 0);
export const staleAssets = (l: Loaded) => l.groups.flatMap((g) => g.assets).filter((a) => a.stale);

/** A path as the chat block gives it: a plain relative path of one file, else null (the server refuses the rest anyway). */
export function cleanPath(value: unknown): string | null {
	if (typeof value !== 'string' || value === '' || value.length > 500 || value.includes('\0') || value.startsWith('/')) return null;
	const parts = value.split('/');
	return parts.some((p) => p === '' || p === '.' || p === '..') ? null : value;
}

/** One asset by its path (the chat block): its entry and, inside a game, its source spec. Null when the file is not there. */
export async function loadAsset(list: List, path: string, read: Read): Promise<Asset | null> {
	const parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
	const found = (await list(parent)).find((e) => e.kind === 'file' && e.name === basename(path));
	if (!found) return null;
	const game = gameOf(path);
	const group = game === null ? null : groupOf(game, path);
	const sources = game === null ? new Map<string, number>() : await sourcesOf(list, game);
	const asset = makeAsset(game ?? '', group, { path, name: found.name, size: found.size, mtime: found.mtime }, sources);
	await applyRecord([asset], sources, game ?? '', read);
	return asset;
}

/** The roots the user granted: not `own`, not `chat`. */
export const grantedRoots = <R extends { id: string }>(roots: R[]) => roots.filter((r) => r.id !== 'own' && r.id !== 'chat');

/** The HTTP status of a failed `afe.files` call (AFE's rejection carries `status`), as text. */
export const statusOf = (err: unknown): string => String((err as { status?: unknown } | null)?.status ?? '');

/** A readable reason for a failed `afe.files` call; `t` is `afe.t`. */
export function errorText(err: unknown, t: (key: string, values?: Record<string, unknown>) => string): string {
	const status = statusOf(err);
	if (['403', '404', '413', '503'].includes(status)) return t(`godot.error.${status}`);
	return t('godot.error.other', { message: err instanceof Error ? err.message : String(err) });
}
