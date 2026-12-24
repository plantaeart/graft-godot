import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseView, viewKey } from './view.ts';

test('kept choices of another shape are no choices', () => {
	const none = { folded: [], hidden: [] };
	for (const bad of [undefined, null, 'x', 3, [], {}, { folded: 'sfx', hidden: { a: 1 } }]) assert.deepEqual(parseView(bad), none);
	assert.deepEqual(parseView({ folded: ['sfx', 4], hidden: ['gone'] }), { folded: ['sfx'], hidden: ['gone'] });
});

test('the key is one AFE takes, the same for a game wherever it is read from, and another for another game', async () => {
	const project = (name: string) => async () => `config_version=5\n\n[application]\n\nconfig/name="${name}"\r\nrun/main_scene="x"\n`;
	const page = await viewKey(project('Saut "à" la corde'), 'games/jump', '/home/me/games/jump');
	assert.match(page, /^[a-z0-9._-]{1,64}$/);
	assert.equal(await viewKey(project('Saut "à" la corde'), '', 'chat:'), page);
	assert.notEqual(await viewKey(project('Dash'), 'games/jump', '/home/me/games/jump'), page);
	const nameless = async () => 'config_version=5\n';
	const gone = async () => { throw new Error('offline'); };
	assert.notEqual(await viewKey(nameless, 'a', '/a'), await viewKey(nameless, 'b', '/b'));
	assert.equal(await viewKey(gone, 'a', '/a'), await viewKey(nameless, 'a', '/a'));
});
