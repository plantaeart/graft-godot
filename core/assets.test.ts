import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	cleanPath, countAssets, errorText, findGames, gameOf, groupOf, kindOf, loadAsset, loadAssets, sourceNames, staleAssets, walk,
	type Entry, type List
} from './assets.ts';

type Tree = Record<string, Record<string, number | null>>; // folder -> { name: mtime | null (a folder) }
/** A fake `afe.files.list` over a tree; a missing folder rejects like the server (404). */
function fake(tree: Tree): List & { calls: string[] } {
	const calls: string[] = [];
	const list = async (path: string): Promise<Entry[]> => {
		calls.push(path);
		const dir = tree[path];
		if (!dir) throw Object.assign(new Error('That is not a folder.'), { status: 404 });
		return Object.entries(dir).map(([name, m]) => ({ name, kind: m === null ? 'folder' : 'file', size: 10, mtime: m ?? 0 }));
	};
	return Object.assign(list, { calls });
}

test('kindOf maps extensions to the kinds MediaView draws', () => {
	assert.equal(kindOf('a.PNG'), 'image');
	assert.equal(kindOf('a.wav'), 'audio');
	assert.equal(kindOf('crate.glb'), 'model');
	assert.equal(kindOf('a.json'), 'text');
	assert.equal(kindOf('a.import'), 'other');
	assert.equal(kindOf('noext'), 'other');
	assert.equal(kindOf('.hidden'), 'other');
});

test('sourceNames: the spec that made each kind of asset', () => {
	assert.deepEqual(sourceNames('sfx', 'coin.wav'), ['coin.sfx.json']);
	assert.deepEqual(sourceNames('music', 'theme.ogg'), ['theme.music.json']);
	assert.deepEqual(sourceNames('models', 'crate.glb'), ['crate.model.json']);
	assert.deepEqual(sourceNames('tiles', 'ground.png'), ['ground.tileset.json', 'ground.json']);
	assert.deepEqual(sourceNames('sprites', 'hero_walk_left.png'), ['hero_walk_left.json', 'hero_walk.json', 'hero.json']);
});

test('groupOf and gameOf read the path', () => {
	assert.equal(groupOf('', 'assets/audio/sfx/a.wav'), 'sfx');
	assert.equal(groupOf('games/x', 'games/x/assets/sprites/a.png'), 'sprites');
	assert.equal(groupOf('', 'assets/source/a.json'), null);
	assert.equal(gameOf('assets/a.png'), '');
	assert.equal(gameOf('games/x/assets/a.png'), 'games/x');
	assert.equal(gameOf('docs/a.png'), null);
});

test('findGames finds games at the root or below, stops at a game, skips addons and dot folders, caps the count', async () => {
	assert.deepEqual((await findGames(fake({ '': { 'project.godot': 1, assets: null } }))).games, ['']);
	const tree: Tree = {
		'': { b: null, a: null, notes: null, '.git': null },
		a: { 'project.godot': 1, addons: null },
		'a/addons': { 'project.godot': 1 },
		b: { sub: null },
		'b/sub': { 'project.godot': 1 },
		notes: { deep: null },
		'notes/deep': { deeper: null }
	};
	assert.deepEqual((await findGames(fake(tree))).games, ['a', 'b/sub']);
	// depth 1 looks only at the root's children
	assert.deepEqual((await findGames(fake(tree), { depth: 1, limit: 9 })).games, ['a']);
	const capped = await findGames(fake(tree), { depth: 2, limit: 1 });
	assert.deepEqual(capped, { games: ['a'], truncated: true });
});

test('walk is bounded by depth and by count and reports it', async () => {
	const list = fake({
		d: { a: 1, z: 1, sub: null, '.hid': 1 },
		'd/sub': { b: 1, deeper: null },
		'd/sub/deeper': { c: 1 }
	});
	const all = await walk(list, 'd', { depth: 3, limit: 10 });
	assert.deepEqual(all.files.map((f) => f.path), ['d/a', 'd/sub/b', 'd/sub/deeper/c', 'd/z']);
	assert.equal(all.truncated, false);
	const shallow = await walk(list, 'd', { depth: 2, limit: 10 });
	assert.deepEqual(shallow.files.map((f) => f.path), ['d/a', 'd/sub/b', 'd/z']);
	assert.equal(shallow.truncated, true);
	const few = await walk(list, 'd', { depth: 3, limit: 2 });
	assert.equal(few.files.length, 2);
	assert.equal(few.truncated, true);
});

const GAME: Tree = {
	'g/assets/sprites': { 'hero_idle.png': 100, 'hero_walk.png': 300, 'hero_idle.png.import': 5 },
	'g/assets/tiles': { 'ground.png': 100 },
	'g/assets/audio/sfx': { 'coin.wav': 200, 'coin.wav.import': 1 },
	'g/assets/audio/music': {},
	'g/assets/models': { 'crate.glb': 100, 'crate_lib.tres': 100 },
	'g/assets/source': { 'hero.json': 200, 'coin.sfx.json': 150, 'crate.model.json': 50 }
};

test('loadAssets groups assets, ignores imports and non-matching files, links specs and flags the stale ones', async () => {
	const loaded = await loadAssets(fake(GAME), 'g');
	assert.deepEqual(loaded.groups.map((g) => [g.id, g.assets.map((a) => a.name)]), [
		['sprites', ['hero_idle.png', 'hero_walk.png']],
		['tiles', ['ground.png']],
		['sfx', ['coin.wav']],
		['models', ['crate.glb']]
	]);
	assert.equal(countAssets(loaded), 5);
	// hero.json (200) is newer than hero_idle (100) and older than hero_walk (300); coin spec (150) is older than the wav (200); crate spec older too.
	assert.deepEqual(staleAssets(loaded).map((a) => a.name), ['hero_idle.png']);
	const coin = loaded.groups[2].assets[0];
	assert.equal(coin.source?.path, 'g/assets/source/coin.sfx.json');
	assert.equal(loaded.groups[1].assets[0].source, null);
});

test('loadAssets works without assets/source, with a game at the root, and rethrows other errors', async () => {
	const none = await loadAssets(fake({ 'assets/audio/sfx': { 'a.wav': 1 } }), '');
	assert.equal(countAssets(none), 1);
	assert.equal(none.groups[0].assets[0].source, null);
	await assert.rejects(loadAssets(async () => { throw Object.assign(new Error('refused'), { status: 403 }); }, 'g'), /refused/);
});

test('loadAsset reads one asset, its spec, and null for a missing file', async () => {
	const list = fake(GAME);
	const a = await loadAsset(list, 'g/assets/audio/sfx/coin.wav');
	assert.equal(a?.group, 'sfx');
	assert.equal(a?.source?.mtime, 150);
	assert.equal(a?.stale, false);
	assert.equal(await loadAsset(list, 'g/assets/audio/sfx/none.wav'), null);
	const stray = await loadAsset(fake({ docs: { 'a.png': 1 } }), 'docs/a.png');
	assert.equal(stray?.group, null);
	assert.equal(stray?.source, null);
});

test('cleanPath accepts plain relative file paths only', () => {
	assert.equal(cleanPath('assets/a.png'), 'assets/a.png');
	for (const bad of [undefined, 3, '', '/etc/x', '../x', 'a/../b', 'a//b', 'a/./b', 'a\0b', 'x'.repeat(501)]) assert.equal(cleanPath(bad), null);
});

test('errorText names the HTTP cause in the user language', () => {
	const t = (key: string, v?: Record<string, unknown>) => `${key}${v ? JSON.stringify(v) : ''}`;
	assert.equal(errorText(Object.assign(new Error('x'), { status: 413 }), t), 'godot.error.413');
	assert.equal(errorText(Object.assign(new Error('x'), { status: 403 }), t), 'godot.error.403');
	assert.equal(errorText(new Error('boom'), t), 'godot.error.other{"message":"boom"}');
	assert.equal(errorText('weird', t), 'godot.error.other{"message":"weird"}');
});
