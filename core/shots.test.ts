import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Entry, List } from './assets.ts';
import { loadShots, SHOT_LIMITS } from './shots.ts';

type Tree = Record<string, Record<string, number | [number]>>; // folder -> { name: mtime of a file, or [mtime] of a folder }
function fake(tree: Tree, refused: Record<string, number> = {}): List & { calls: string[] } {
	const calls: string[] = [];
	const list = async (path: string): Promise<Entry[]> => {
		calls.push(path);
		const status = refused[path] ?? (tree[path] ? 0 : 404);
		if (status) throw Object.assign(new Error('refused'), { status });
		return Object.entries(tree[path]).map(([name, m]) => ({ name, kind: Array.isArray(m) ? 'folder' : 'file', size: 10, mtime: Array.isArray(m) ? m[0] : m }));
	};
	return Object.assign(list, { calls });
}
const names = (s: Awaited<ReturnType<typeof loadShots>>) => s.folders.map((f) => [f.dir, f.shots.map((x) => x.name)]);

test('a game with no test-results has no pictures', async () => {
	assert.deepEqual(await loadShots(fake({ g: {} }), 'g'), { folders: [], count: 0, truncated: false, unlisted: [] });
});

test('pictures are grouped by subfolder, nested ones and the root included, newest first; other files are ignored', async () => {
	const list = fake({
		'g/test-results': { 'm.png': 50, 'report.xml': 99, '.gdignore': 99, '.cache': [99], photos: [10], 'level-1': [90] },
		'g/test-results/photos': { 'a.png': 10, 'b.jpg': 30, 'notes.txt': 99 },
		'g/test-results/level-1': { 'log.json': 5, boss: [90] },
		'g/test-results/level-1/boss': { 'start.png': 90 }
	});
	const shots = await loadShots(list, 'g');
	assert.deepEqual(names(shots), [['level-1/boss', ['start.png']], ['', ['m.png']], ['photos', ['b.jpg', 'a.png']]]);
	assert.equal(shots.folders[0].shots[0].path, 'g/test-results/level-1/boss/start.png');
	assert.deepEqual([shots.count, shots.truncated], [4, false]);
	assert.ok(!list.calls.includes('g/test-results/.cache'));
});

test('a big folder is cut to the newest pictures and says so; folders past the limits are not listed', async () => {
	const many = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`${i}.png`, i]));
	const cut = await loadShots(fake({ 'test-results': many }), '', { ...SHOT_LIMITS, pictures: 2 });
	assert.deepEqual([names(cut), cut.count, cut.truncated], [[['', ['4.png', '3.png']]], 2, true]);

	const tree: Tree = { 'test-results': { old: [1], new: [2] }, 'test-results/new': { 'a.png': 1, deep: [1] }, 'test-results/old': { 'b.png': 1 }, 'test-results/new/deep': { 'c.png': 1 } };
	const few = fake(tree);
	const newest = await loadShots(few, '', { ...SHOT_LIMITS, folders: 2 });
	assert.deepEqual([few.calls, newest.truncated], [['test-results', 'test-results/new'], true]);
	const shallow = await loadShots(fake(tree), '', { ...SHOT_LIMITS, depth: 1 });
	assert.deepEqual([shallow.folders.map((f) => f.dir).sort(), shallow.truncated], [['new', 'old'], true]);
});

test('a folder AFE refuses to list is named, the others still show', async () => {
	const tree: Tree = { 'g/test-results': { huge: [1], ok: [1] }, 'g/test-results/ok': { 'a.png': 1 } };
	const shots = await loadShots(fake(tree, { 'g/test-results/huge': 413 }), 'g');
	assert.deepEqual([shots.count, shots.unlisted], [1, ['test-results/huge']]);
	assert.deepEqual((await loadShots(fake({}, { 'g/test-results': 413 }), 'g')).unlisted, ['test-results']);
});
