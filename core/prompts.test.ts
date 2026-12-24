import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from '../ui/locales/en.json' with { type: 'json' };
import fr from '../ui/locales/fr.json' with { type: 'json' };
import { makeAsset } from './assets.ts';
import { actionMessage, manyMessage, shotMessage } from './prompts.ts';

const t = (key: string, v: Record<string, unknown> = {}) => {
	const found = key.split('.').reduce<any>((o, k) => o?.[k], en);
	return typeof found === 'string' ? found.replace(/\{(\w+)\}/g, (_, n) => String(v[n])) : key;
};
const sfx = makeAsset('g', 'sfx', { path: 'g/assets/audio/sfx/coin.wav', name: 'coin.wav', size: 1, mtime: 9 }, new Map([['coin.sfx.json', 5]]));
const tile = makeAsset('g', 'tiles', { path: 'g/assets/tiles/a.png', name: 'a.png', size: 1, mtime: 9 }, new Map());

test('actions send a clean sentence naming the skill, and the paths in the note', () => {
	const m = actionMessage(t, 'regenerate', sfx, 'g', 'Games');
	assert.equal(m.text, 'Regenerate the coin.wav sound effect of the game g with a new seed, using the afe-godot-art skill, then import it again.');
	assert.equal(m.note, 'Asset: g/assets/audio/sfx/coin.wav\nFolder: Games\nSource spec: g/assets/source/coin.sfx.json');
	assert.match(actionMessage(t, 'regenerate', tile, 'g', 'Games').text, /from its source spec/);
	for (const action of ['tweak', 'use'] as const) assert.match(actionMessage(t, action, tile, 'g', 'Games').text, /afe-godot-art/);
	assert.equal(actionMessage(t, 'use', tile, 'g', 'Games').note, 'Asset: g/assets/tiles/a.png\nFolder: Games');
});

test('outdated assets are rebuilt from their specs with the command first, never with a new seed', () => {
	const one = manyMessage(t, 'outdated', [sfx], 'g', 'Games');
	const many = manyMessage(t, 'outdated', [sfx, tile], 'g', 'Games');
	for (const { text } of [one, many]) {
		assert.match(text, /first run `just art --outdated` on the game \(afe-godot-art skill\), ask me about anything it leaves alone/);
		assert.doesNotMatch(text, /seed/);
	}
	assert.match(many.text, /: coin\.wav, a\.png\.$/);
	assert.match(many.note, /coin\.wav <- g\/assets\/source\/coin\.sfx\.json/);
});

test('the English and French catalogues have the same keys and the same arguments', () => {
	const flat = (o: object, p = ''): Record<string, string> =>
		Object.entries(o).reduce((acc, [k, v]) => (typeof v === 'string' ? { ...acc, [p + k]: v } : { ...acc, ...flat(v, `${p}${k}.`) }), {});
	const a = flat(en), b = flat(fr);
	assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort());
	const args = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).filter((n) => !['one', 'other'].includes(n)).sort().join();
	for (const k of Object.keys(a)) assert.equal(args(b[k]), args(a[k]), k);
});

test('a long selection keeps the note within what AFE takes, says how many paths are left out, and names every asset in the text', () => {
	const assets = Array.from({ length: 200 }, (_, i) => ({ ...tile, name: `${i}.png`, path: `g/assets/tiles/${'x'.repeat(40)}${i}.png` }));
	const { text, note } = manyMessage(t, 'use', assets, 'g', 'Games');
	assert.ok(note.length <= 2000);
	const paths = note.split('\n').filter((l) => l.startsWith('g/')).length;
	assert.ok(paths > 10 && note.endsWith(`And ${200 - paths} more, named in the message.`));
	assert.match(text, /, 199\.png/);
});

test('a picture goes back to the assistant with its path in the note, never as an asset to make again', () => {
	const m = shotMessage(t, { path: 'g/test-results/level-1/start.png', name: 'start.png', size: 1, mtime: 1 }, 'g', 'Games');
	assert.match(m.text, /^Look at the picture start\.png of the game g: .*afe-godot-testing/);
	assert.equal(m.note, 'Picture: g/test-results/level-1/start.png\nFolder: Games');
});
