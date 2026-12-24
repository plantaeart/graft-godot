import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import AssetsAsset from '../../ui/components/assets-asset.svelte';
import AssetsBadge from '../../ui/components/assets-badge.svelte';
import AssetsTool from '../../ui/components/assets-tool.svelte';
import GamesPage from '../../ui/components/games-page.svelte';
import { formatRecord, hashText, RECORD_NAME } from '../../.agents/skills/afe-godot-art/scripts/record.ts';
import { addShots, makeGame, tempRoot, write } from '../support/game.ts';
import { fakeAfe } from './fake-afe.ts';

const group = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name}`) });
/** The game the dropdown shows. */
const shown = (name: string) => screen.findByRole('option', { name, selected: true });
const src = (el: HTMLElement) => el.getAttribute('src') ?? el.dataset.src;

test('T-GODOT-ASSETS-CMP-001 the Games page lists the assets of a game by group, with previews served by afe.files.url', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	const { afe } = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe } });
	await shown('jump');
	expect(await screen.findByText('5 assets')).toBeTruthy();
	expect(within(group('Sprites')).getByRole('img', { name: 'hero_idle.png' }).getAttribute('src')).toBe('/files/g1/jump/assets/sprites/hero_idle.png');
	expect(within(group('Tiles')).getByRole('img', { name: 'ground.png' })).toBeTruthy();
	expect(src(within(group('Sound effects')).getByText('coin.wav', { selector: 'figcaption' }).parentElement!.querySelector('audio')!)).toBe('/files/g1/jump/assets/audio/sfx/coin.wav');
	expect(within(group('Music')).getByText('theme.wav', { selector: 'figcaption' })).toBeTruthy();
	expect(src(within(group('Models')).getByRole('img', { name: 'crate.glb' }))).toBe('/files/g1/jump/assets/models/crate.glb');
	// Imports and other files are not assets; only the sheet whose spec is newer is flagged.
	expect(screen.queryByText(/\.import/)).toBeNull();
	expect(screen.getAllByText('source spec changed')).toHaveLength(1);
	expect(within(screen.getByRole('article', { name: 'hero_idle.png' })).getByText('source spec changed')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-002 several games get a picker; an empty game, no folder granted and a folder with no game each say so', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games, 'jump');
	write(games, { 'empty/project.godot': 'x' });
	const { afe } = fakeAfe({ folders: { g1: games } });
	render(GamesPage, { props: { afe } });
	expect(await screen.findByText(/No assets in empty yet/)).toBeTruthy();
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g1:jump');
	expect(await screen.findByText('5 assets')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-003 with no granted folder the page explains where to grant one', async () => {
	render(GamesPage, { props: { afe: fakeAfe().afe } });
	expect((await screen.findByText(/No games folder yet/)).textContent).toMatch(/Grafts page.*Folders…/);
});

test('T-GODOT-ASSETS-CMP-004 a granted folder with no game says so', async () => {
	const dir = tempRoot();
	write(dir, { 'notes/readme.txt': 'x' });
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: dir }, labels: { g1: 'Docs' } }).afe } });
	expect(await screen.findByText('No Godot game found in Docs. A game is a folder with a project.godot file.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-005 a refused or failing folder shows a readable message, not an exception', async () => {
	const games = tempRoot();
	makeGame(games);
	for (const [status, message] of [[403, /outside the granted folder/], [413, /too big/], [503, /offline/]] as const) {
		const { unmount } = render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games }, fail: { status } }).afe } });
		expect((await screen.findByRole('alert')).textContent).toMatch(message);
		unmount();
	}
});

test('T-GODOT-ASSETS-CMP-019 a granted folder that is gone is named, the other games still show, and a folder can still be added', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	const gone = `${tempRoot()}/gone`;
	const request = async () => {};
	const { unmount } = render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: gone, g2: games }, labels: { g1: 'Old games', g2: 'Games' }, request }).afe } });
	await shown('jump');
	expect(screen.getByText('The folder Old games is not there any more. Put it back, or add another folder.')).toBeTruthy();
	expect(screen.getByRole('button', { name: 'Add games folder' })).toBeTruthy();
	unmount();
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: gone }, labels: { g1: 'Old games' }, request }).afe } });
	expect(await screen.findByText(/The folder Old games is not there any more/)).toBeTruthy();
	expect(screen.getByRole('button', { name: 'Add games folder' })).toBeTruthy();
	expect(screen.queryByText(/No Godot game found/)).toBeNull();
	cleanup();
	// Two gone folders of one name, beside one with no game: each is told.
	const empty = tempRoot();
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: gone, g2: gone, g3: empty }, labels: { g1: 'Games', g2: 'Games', g3: 'Docs' }, request }).afe } });
	expect(await screen.findAllByText(/The folder Games is not there any more/)).toHaveLength(2);
	expect(screen.getByText(/No Godot game found in Docs/)).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-006 an action asks to send a clean sentence naming the skill, the game and the asset, with the paths in the note; nothing is sent before the user confirms', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const fake = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe: fake.afe } });
	const coin = await screen.findByRole('article', { name: 'coin.wav' });
	await u.click(within(coin).getByRole('button', { name: 'Actions for coin.wav' }));
	await u.click(within(coin).getByRole('menuitem', { name: 'Regenerate with a new seed' }));
	expect(fake.sent).toEqual([]);
	expect(fake.asked).toEqual([
		{
			text: 'Regenerate the coin.wav sound effect of the game jump with a new seed, using the afe-godot-art skill, then import it again.',
			note: 'Asset: jump/assets/audio/sfx/coin.wav\nFolder: Games\nSource spec: jump/assets/source/coin.sfx.json'
		}
	]);
	// An asset with no spec cannot be regenerated, only tweaked or used.
	const tile = screen.getByRole('article', { name: 'ground.png' });
	await u.click(within(tile).getByRole('button', { name: 'Actions for ground.png' }));
	expect(within(tile).queryByRole('menuitem', { name: /Regenerate/ })).toBeNull();
	await u.click(within(tile).getByRole('menuitem', { name: 'Use it in a scene' }));
	expect(fake.asked[1].text).toMatch(/Use the ground.png asset of the game jump in a scene.*afe-godot-art/);
});

test('T-GODOT-ASSETS-CMP-015 an AFE without confirmSend still sends the action at once', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const fake = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' }, noConfirm: true });
	render(GamesPage, { props: { afe: fake.afe } });
	const coin = await screen.findByRole('article', { name: 'coin.wav' });
	await u.click(within(coin).getByRole('button', { name: 'Actions for coin.wav' }));
	await u.click(within(coin).getByRole('menuitem', { name: 'Use it in a scene' }));
	expect(fake.sent).toHaveLength(1);
});

test('T-GODOT-ASSETS-CMP-007 the source spec is read only when opened and shown as text', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const reads: string[] = [];
	const { afe } = fakeAfe({ folders: { g1: games } });
	const read = (afe as any).files.read;
	(afe as any).files.read = (r: string, p: string) => (reads.push(p), read(r, p));
	render(GamesPage, { props: { afe } });
	const coin = await screen.findByRole('article', { name: 'coin.wav' });
	expect(reads).not.toContain('jump/assets/source/coin.sfx.json');
	await u.click(within(coin).getByText('How it was made'));
	await waitFor(() => expect(within(coin).getByLabelText('jump/assets/source/coin.sfx.json').textContent).toContain('"pickupCoin"'));
	expect(reads.filter((p) => p !== 'jump/project.godot')).toEqual(['jump/assets/source/coin.sfx.json']);
	const tile = screen.getByRole('article', { name: 'ground.png' });
	await u.click(within(tile).getByText('How it was made'));
	expect(within(tile).getByText('No source spec was kept for this asset.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-008 the toolbar tool shows the open chat project and says so when there is none', async () => {
	const project = tempRoot();
	write(project, { 'project.godot': 'x', 'assets/audio/sfx/a.wav': 'RIFF' });
	const { unmount } = render(AssetsTool, { props: { afe: fakeAfe({ folders: { chat: project }, labels: { chat: 'Chat folder' }, chatId: 'c1' }).afe } });
	await screen.findByRole('heading', { name: 'Chat folder' });
	expect(src((await screen.findByRole('article', { name: 'a.wav' })).querySelector('audio')!)).toBe('/files/chat/assets/audio/sfx/a.wav');
	expect(screen.queryByRole('combobox')).toBeNull();
	unmount();
	render(AssetsTool, { props: { afe: fakeAfe().afe } });
	expect(await screen.findByText('This chat has no game folder to show yet.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-009 the chat block shows one asset, defaults to the chat root, and survives odd props', async () => {
	const project = tempRoot();
	makeGame(project, 'jump');
	const { afe } = fakeAfe({ folders: { chat: project } });
	render(AssetsAsset, { props: { afe, props: { path: 'jump/assets/audio/sfx/coin.wav' } } });
	const card = await screen.findByRole('article', { name: 'coin.wav' });
	expect(within(card).getByText('How it was made')).toBeTruthy();
	for (const props of [{}, { path: 7 }, { path: '../etc/passwd' }, { path: 'a/b.png', root: 5 }]) {
		const { unmount } = render(AssetsAsset, { props: { afe, props } });
		await waitFor(() => expect(screen.queryByRole('article', { name: 'b.png' })).toBeNull());
		unmount();
	}
	render(AssetsAsset, { props: { afe, props: { path: 'jump/assets/audio/sfx/none.wav' } } });
	expect(await screen.findByText('The file jump/assets/audio/sfx/none.wav is not there.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-010 the badge component puts the number of outdated assets on the tab, and removes it when none is or the folder cannot be read', async () => {
	const project = tempRoot();
	makeGame(project, 'jump');
	const stale = fakeAfe({ folders: { chat: project }, chatId: 'c1' });
	render(AssetsBadge, { props: { afe: stale.afe } });
	await waitFor(() => expect(stale.badges).toEqual([{ count: 1, tone: 'warning' }]));
	const fresh = fakeAfe({ folders: { chat: tempRoot() } });
	render(AssetsBadge, { props: { afe: fresh.afe } });
	await waitFor(() => expect(fresh.badges).toEqual([null]));
	const failing = fakeAfe({ folders: { chat: project }, fail: { status: 503 } });
	render(AssetsBadge, { props: { afe: failing.afe } });
	await waitFor(() => expect(failing.badges).toEqual([null]));
});

test('T-GODOT-ASSETS-CMP-017 several selected assets go in one message; only those with a source spec are regenerated; sending clears the selection', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const fake = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe: fake.afe } });
	await u.click(await screen.findByRole('checkbox', { name: 'Select ground.png' }));
	const bar = () => screen.getByRole('group', { name: 'Selected assets' });
	expect(within(bar()).getByText('1 selected')).toBeTruthy();
	expect((within(bar()).getByRole('button', { name: 'Regenerate (0)' }) as HTMLButtonElement).disabled).toBe(true);
	await u.click(screen.getByRole('checkbox', { name: 'Select hero_idle.png' }));
	await u.click(screen.getByRole('checkbox', { name: 'Select coin.wav' }));
	await u.click(within(bar()).getByRole('button', { name: 'Regenerate (2)' }));
	expect(fake.asked).toEqual([
		{
			text: 'Regenerate these 2 assets of the game jump from their source specs (sound effects with a new seed), using the afe-godot-art skill, then import them again: hero_idle.png, coin.wav.',
			note: 'Folder: Games\njump/assets/sprites/hero_idle.png <- jump/assets/source/hero.json\njump/assets/audio/sfx/coin.wav <- jump/assets/source/coin.sfx.json'
		}
	]);
	await waitFor(() => expect(screen.queryByRole('group', { name: 'Selected assets' })).toBeNull());
	await u.click(screen.getByRole('button', { name: 'Select all' }));
	await u.click(within(bar()).getByRole('button', { name: 'Use in a scene' }));
	expect(fake.asked[1].text).toMatch(/^Use these 5 assets of the game jump in a scene: hero_idle.png, ground.png,/);
});

test('T-GODOT-ASSETS-CMP-018 Regenerate outdated asks for every outdated asset, and a cancelled message keeps them selected', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const fake = fakeAfe({ folders: { g1: games }, cancel: true });
	render(GamesPage, { props: { afe: fake.afe } });
	await u.click(await screen.findByRole('button', { name: 'Regenerate outdated (1)' }));
	expect(fake.asked[0].text).toBe(
		'Make the outdated hero_idle.png asset of the game jump again from its edited source spec: first run `just art --outdated` on the game (afe-godot-art skill), ask me about anything it leaves alone, then import it again.'
	);
	expect((screen.getByRole('checkbox', { name: 'Select hero_idle.png' }) as HTMLInputElement).checked).toBe(true);
	await u.click(screen.getByRole('button', { name: 'Clear' }));
	expect(screen.queryByText('1 selected')).toBeNull();
});

test('T-GODOT-ASSETS-CMP-012 with an AFE that can ask for a folder, Add games folder asks and then shows the new game; when nothing was added the game shown stays', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games, 'jump');
	let asked = 0;
	const folders: Record<string, string> = { g1: games };
	const { afe } = fakeAfe({
		folders,
		request: async () => {
			if (asked++) return;
			const more = tempRoot();
			makeGame(more, 'dash');
			folders.g2 = more;
		}
	});
	render(GamesPage, { props: { afe } });
	await shown('jump');
	await u.click(screen.getByRole('button', { name: 'Add games folder' }));
	await waitFor(() => expect(asked).toBe(1));
	await shown('dash');
	await waitFor(() => expect(screen.getByRole('article', { name: 'coin.wav' }).querySelector('audio')!.getAttribute('src')).toBe('/files/g2/dash/assets/audio/sfx/coin.wav'));
	await u.click(screen.getByRole('button', { name: 'Add games folder' }));
	await waitFor(() => expect(asked).toBe(2));
	await shown('dash');
});

test('T-GODOT-ASSETS-CMP-013 with an AFE that cannot ask yet, the page says how to add a game and shows no button', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games } }).afe } });
	await shown('jump');
	expect(screen.getByText(/To add a game: Grafts page.*Folders….*project\.godot/)).toBeTruthy();
	expect(screen.queryByRole('button', { name: 'Add games folder' })).toBeNull();
});

test('T-GODOT-ASSETS-CMP-016 with no granted folder and an AFE that can ask, one button chooses the games folder and the game then shows', async () => {
	const u = userEvent.setup();
	const folders: Record<string, string> = {};
	const { afe } = fakeAfe({
		folders,
		request: async () => {
			const games = tempRoot();
			makeGame(games, 'jump');
			folders.g1 = games;
		}
	});
	render(GamesPage, { props: { afe } });
	expect((await screen.findByText(/No games folder yet/)).textContent).not.toMatch(/Grafts page/);
	await u.click(screen.getByRole('button', { name: 'Choose the games folder' }));
	await shown('jump');
});

test('T-GODOT-ASSETS-CMP-014 a granted folder that holds no game is named next to the games that were found', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	const docs = tempRoot();
	write(docs, { 'notes/readme.txt': 'x' });
	const { afe } = fakeAfe({ folders: { g1: games, g2: docs }, labels: { g1: 'Games', g2: 'Docs' } });
	render(GamesPage, { props: { afe } });
	await shown('jump');
	expect(await screen.findByText('No Godot project in Docs. A game folder has a project.godot file at its root.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-022 a granted folder goes by its own name, in the dropdown, the messages and the note for the assistant', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games, 'x');
	const fake = fakeAfe({
		folders: { g1: `${games}/x`, g2: tempRoot(), g3: `${games}/gone` },
		labels: { g1: 'Games', g2: 'Games', g3: 'Games' },
		names: { g1: 'demo', g2: 'notes', g3: 'old' }
	});
	render(GamesPage, { props: { afe: fake.afe } });
	await shown('demo');
	expect(screen.getByText(/^No Godot project in notes\./)).toBeTruthy();
	expect(screen.getByText(/^The folder old is not there any more/)).toBeTruthy();
	const tile = await screen.findByRole('article', { name: 'ground.png' });
	await u.click(within(tile).getByRole('button', { name: 'Actions for ground.png' }));
	await u.click(within(tile).getByRole('menuitem', { name: 'Use it in a scene' }));
	expect(fake.asked[0].text).toMatch(/of the game demo in a scene/);
	expect(fake.asked[0].note).toBe('Asset: assets/tiles/ground.png\nFolder: demo');
	cleanup();
	// An older AFE gives no folder name: the label stands in.
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: `${games}/x` }, labels: { g1: 'Games' } }).afe } });
	await shown('Games');
});

test('T-GODOT-ASSETS-CMP-023 games of one name are told apart in the dropdown, the others keep their plain name', async () => {
	const games = tempRoot();
	for (const path of ['a/demo', 'b/demo', 'dash']) makeGame(games, path);
	const { afe } = fakeAfe({
		folders: { g1: games, g2: `${games}/a/demo`, g3: `${games}/b/demo` },
		labels: { g1: 'Games', g2: 'Games', g3: 'Games' },
		names: { g1: 'dev', g2: 'demo', g3: 'demo' }
	});
	render(GamesPage, { props: { afe } });
	await shown('demo (dev/a)');
	expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['demo (dev/a)', 'demo (dev/b)', 'dash', 'demo (Games) 1', 'demo (Games) 2']);
});

test('T-GODOT-ASSETS-CMP-024 the whole path of the selected game shows under the dropdown and on each option, with the separator of its root; without a path from AFE neither does', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	for (const path of ['2d/jump', 'dash']) makeGame(games, path);
	const folders = { g1: games, g2: games, g3: `${games}/dash` };
	const names = { g1: 'dev', g2: 'work', g3: 'solo' };
	const { afe } = fakeAfe({ folders, names, paths: { g1: '/home/me/dev', g2: 'C:\\Users\\me\\work', g3: 'D:\\solo' } });
	render(GamesPage, { props: { afe } });
	expect(await screen.findByText('/home/me/dev/2d/jump')).toBeTruthy();
	expect(screen.getAllByRole('option').map((o) => o.title)).toEqual([
		'/home/me/dev/2d/jump',
		'/home/me/dev/dash',
		'C:\\Users\\me\\work\\2d\\jump',
		'C:\\Users\\me\\work\\dash',
		'D:\\solo'
	]);
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g2:2d/jump');
	expect(await screen.findByText('C:\\Users\\me\\work\\2d\\jump')).toBeTruthy();
	expect(screen.queryByText('/home/me/dev/2d/jump')).toBeNull();
	cleanup();
	const { container } = render(GamesPage, { props: { afe: fakeAfe({ folders, names }).afe } });
	await screen.findByText('5 assets');
	expect(container.querySelector('.path')).toBeNull();
	expect(screen.getAllByRole('option').some((o) => o.hasAttribute('title'))).toBe(false);
});

test('T-GODOT-ASSETS-CMP-025 with their paths, games of one name are told apart by the folder they are in, with no number', async () => {
	const games = tempRoot();
	for (const path of ['a/demo', 'b/demo', 'c/demo']) makeGame(games, path);
	const { afe } = fakeAfe({
		folders: { g1: `${games}/a/demo`, g2: `${games}/b/demo`, g3: `${games}/c`, g4: `${games}/a/demo` },
		labels: { g1: 'Games (/a/demo)', g2: 'Games (/srv/b/demo)', g3: 'Games (c)', g4: 'Games (D:\\w\\demo)' },
		names: { g1: 'demo', g2: 'demo', g3: 'c', g4: 'demo' },
		paths: { g1: '/demo', g2: '/srv/b/demo', g3: '/srv/c', g4: 'D:\\w\\demo' }
	});
	render(GamesPage, { props: { afe } });
	await shown('demo (/)');
	expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['demo (/)', 'demo (/srv/b)', 'demo (/srv/c)', 'demo (D:\\w)']);
});

/** makeGame's game with a record of hero.json and coin.sfx.json, whose dates say the opposite of their contents: only the sound was edited. */
function recordedGame(record?: string) {
	const games = tempRoot();
	makeGame(games, 'jump');
	const made = { 'hero.json': '{"palette": {"k": "#000000"}}', 'coin.sfx.json': '{"preset": "pickupCoin", "seed": 1}' };
	const specs = Object.fromEntries(Object.entries(made).map(([n, text]) => [n, { kind: 'sprite' as const, spec: hashText(text), outputs: {} }]));
	write(games, { [`jump/assets/source/${RECORD_NAME}`]: record ?? formatRecord(specs) });
	return games;
}
const flagged = () => screen.getAllByText('source spec changed').map((el) => el.closest('article')?.getAttribute('aria-label'));

test('T-GODOT-ASSETS-CMP-020 with a record the page, the chat block and the badge go by the content of the specs; with a damaged one by their dates', async () => {
	for (const [record, name] of [[undefined, 'coin.wav'], ['<<<<<<< HEAD', 'hero_idle.png']] as const) {
		const games = recordedGame(record);
		const { afe, badges } = fakeAfe({ folders: { g1: games, chat: games } });
		render(GamesPage, { props: { afe } });
		await screen.findByText('5 assets');
		expect(flagged()).toEqual([name]);
		cleanup();
		render(AssetsAsset, { props: { afe, props: { path: 'jump/assets/audio/sfx/coin.wav' } } });
		await screen.findByRole('article', { name: 'coin.wav' });
		expect(screen.queryAllByText('source spec changed')).toHaveLength(name === 'coin.wav' ? 1 : 0);
		cleanup();
		render(AssetsBadge, { props: { afe } });
		await waitFor(() => expect(badges).toEqual([{ count: 1, tone: 'warning' }]));
		cleanup();
	}
});

test('T-GODOT-ASSETS-CMP-021 Regenerate outdated on an edited sound asks to rebuild it from its spec, not with a new seed', async () => {
	const u = userEvent.setup();
	const fake = fakeAfe({ folders: { g1: recordedGame() }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe: fake.afe } });
	await u.click(await screen.findByRole('button', { name: 'Regenerate outdated (1)' }));
	expect(fake.asked[0].text).toMatch(/^Make the outdated coin.wav asset of the game jump again from its edited source spec: first run `just art --outdated`/);
	expect(fake.asked[0].text).not.toMatch(/seed/);
});

const part = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} \\(`) });
/** Its box in the Shown parts menu, which jsdom keeps closed (no role query finds it). */
const tick = (name: string) => screen.getByLabelText<HTMLInputElement>(new RegExp(`^${name} \\(`));
const cards = () => screen.queryAllByRole('article').map((el) => el.getAttribute('aria-label'));

test('T-GODOT-ASSETS-CMP-026 a part folds and unfolds from its header with the keyboard, its count stays; Fold all and Unfold all do every part', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	addShots(games, 'jump', { 'level-1/start.png': 10 });
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games } }).afe } });
	await screen.findByText('5 assets');
	expect(part('Sprites').getAttribute('aria-expanded')).toBe('true');
	part('Sprites').focus();
	await u.keyboard('{Enter}');
	expect(part('Sprites').getAttribute('aria-expanded')).toBe('false');
	expect(part('Sprites').textContent).toMatch(/Sprites \(1\)/);
	expect(cards()).not.toContain('hero_idle.png');
	await u.keyboard(' ');
	expect(cards()).toContain('hero_idle.png');
	await u.click(screen.getByRole('button', { name: 'Fold all' }));
	expect(cards()).toEqual([]);
	await u.click(part('Screenshots'));
	expect(part('level-1').getAttribute('aria-expanded')).toBe('false');
	await u.click(screen.getByRole('button', { name: 'Unfold all' }));
	expect(cards()).toEqual(['hero_idle.png', 'ground.png', 'coin.wav', 'theme.wav', 'crate.glb', 'start.png']);
});

test('T-GODOT-ASSETS-CMP-027 a hidden part is not shown, a line says how many are and how many outdated assets they hold, and one button shows them all again', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games } }).afe } });
	await screen.findByText('5 assets');
	expect(screen.queryByText(/hidden/)).toBeNull();
	expect(tick('Sound effects').checked).toBe(true);
	await u.click(tick('Sound effects'));
	expect(screen.queryByRole('region', { name: 'Sound effects' })).toBeNull();
	expect(screen.getByText('1 part is hidden.')).toBeTruthy();
	await u.click(tick('Sprites'));
	expect(screen.getByText('2 parts are hidden. 1 hidden asset is outdated.')).toBeTruthy();
	expect(screen.queryByRole('button', { name: /Regenerate outdated/ })).toBeNull();
	for (const name of ['Tiles', 'Music', 'Models', 'Screenshots']) await u.click(tick(name));
	expect(screen.queryAllByRole('region')).toEqual([]);
	expect(screen.queryByText(/No assets in/)).toBeNull();
	expect(screen.queryByRole('button', { name: 'Select all' })).toBeNull();
	await u.click(screen.getByRole('button', { name: 'Show all parts' }));
	expect(screen.getAllByRole('region')).toHaveLength(6);
	expect(tick('Sprites').checked).toBe(true);
	expect(screen.queryByText(/hidden/)).toBeNull();
});

test('T-GODOT-ASSETS-CMP-028 Select all leaves hidden parts out and says how many are in folded ones; hiding a part takes its assets out of the selection', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	addShots(games, 'jump', { 'a.png': 10 });
	const fake = fakeAfe({ folders: { g1: games } });
	render(GamesPage, { props: { afe: fake.afe } });
	await screen.findByText('5 assets');
	await u.click(tick('Music'));
	await u.click(part('Models'));
	await u.click(screen.getByRole('button', { name: 'Select all' }));
	const bar = screen.getByRole('group', { name: 'Selected assets' });
	expect(within(bar).getByText('4 selected, 1 in folded parts')).toBeTruthy();
	await u.click(tick('Tiles'));
	expect(within(bar).getByText('3 selected, 1 in folded parts')).toBeTruthy();
	await u.click(within(bar).getByRole('button', { name: 'Use in a scene' }));
	expect(fake.asked[0].text).toMatch(/: hero_idle\.png, coin\.wav, crate\.glb\./);
	expect(fake.asked[0].note).not.toMatch(/ground|theme|a\.png/);
});

test('T-GODOT-ASSETS-CMP-029 folded and hidden parts are back after a reload, for that game alone, in the Dev chat too; nothing is written in the game', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	for (const name of ['jump', 'dash']) {
		makeGame(games, name);
		write(games, { [`${name}/project.godot`]: `config/name="${name}"\n` });
	}
	addShots(games, 'jump', { 'level-1/a.png': 10 });
	const folders = { g1: games };
	const { rows, afe } = fakeAfe({ folders });
	render(GamesPage, { props: { afe } });
	await shown('dash');
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g1:jump');
	await screen.findByRole('article', { name: 'a.png' });
	await u.click(tick('Music'));
	await u.click(part('Tiles'));
	await u.click(part('level-1'));
	const check = () => {
		expect(tick('Music').checked).toBe(false);
		expect(screen.queryByRole('region', { name: 'Music' })).toBeNull();
		for (const name of ['Tiles', 'level-1']) expect(part(name).getAttribute('aria-expanded')).toBe('false');
		expect(part('Sprites').getAttribute('aria-expanded')).toBe('true');
	};
	await waitFor(() => expect(rows.size).toBe(1));
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g1:dash');
	await waitFor(() => expect(tick('Music').checked).toBe(true));
	expect(part('Tiles').getAttribute('aria-expanded')).toBe('true');
	cleanup();
	render(GamesPage, { props: { afe: fakeAfe({ folders, rows }).afe } });
	await shown('dash');
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g1:jump');
	await waitFor(check);
	cleanup();
	render(AssetsTool, { props: { afe: fakeAfe({ folders: { chat: `${games}/jump` }, chatId: 'c1', rows }).afe } });
	await screen.findByText('5 assets');
	check();
});

test('T-GODOT-ASSETS-CMP-030 a hidden part that became empty and a remembered part that no longer exists are not counted; the part is still hidden when it comes back', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const rows = new Map<string, unknown>();
	const fake = fakeAfe({ folders: { g1: games }, rows });
	render(GamesPage, { props: { afe: fake.afe } });
	await screen.findByText('5 assets');
	await u.click(tick('Tiles'));
	await waitFor(() => expect(rows.size).toBe(1));
	const [key] = rows.keys();
	rows.set(key, { hidden: ['tiles', 'gone'], folded: ['screenshots/gone', 'gone'] });
	const tile = `${games}/jump/assets/tiles/ground.png`;
	const bytes = readFileSync(tile);
	rmSync(tile);
	cleanup();
	render(GamesPage, { props: { afe: fake.afe } });
	await screen.findByText('4 assets');
	expect(screen.queryByText(/hidden/)).toBeNull();
	await u.click(part('Music')); // the choice that is kept next
	writeFileSync(tile, bytes);
	await u.click(screen.getByRole('button', { name: 'Refresh' }));
	expect(await screen.findByText('1 part is hidden.')).toBeTruthy();
	expect(tick('Tiles').checked).toBe(false);
});

test('T-GODOT-ASSETS-CMP-031 pictures show by folder, newest first, with their date; they are no assets: not counted, not selectable, never outdated', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const long = `${'very-long-name-'.repeat(12)}end.png`;
	addShots(games, 'jump', { 'm.png': 10, 'photos/old.png': 20, 'photos/new.png': 86400 * 3, [`shots/deep/${long}`]: 50 });
	const fake = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe: fake.afe } });
	await screen.findByText('5 assets');
	const shots = group('Screenshots');
	expect(part('Screenshots').textContent).toMatch(/\(4\)/);
	expect(within(shots).getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['photos', 'shots/deep', 'Not in a folder']);
	expect(within(shots).getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['new.png', 'old.png', long, 'm.png']);
	expect(within(shots).getByRole('img', { name: 'new.png' }).getAttribute('src')).toBe('/files/g1/jump/test-results/photos/new.png');
	expect(within(shots).getByRole('article', { name: 'new.png' }).textContent).toMatch(/Jan \d, 2026/);
	expect(within(shots).queryByRole('checkbox')).toBeNull();
	expect(within(shots).queryByText('source spec changed')).toBeNull();
	await u.click(within(shots).getByRole('button', { name: 'Ask the assistant about new.png' }));
	await u.click(within(shots).getByRole('menuitem', { name: 'Fix what looks wrong here' }));
	expect(fake.asked[0].text).toMatch(/^Look at the picture new\.png of the game jump: .*afe-godot-testing/);
	expect(fake.asked[0].note).toBe('Picture: jump/test-results/photos/new.png\nFolder: Games');
	expect(fake.sent).toEqual([]);
});

test('T-GODOT-ASSETS-CMP-032 a game without pictures says how to get some, in English and in French, also when it has no assets', async () => {
	const games = tempRoot();
	write(games, { 'empty/project.godot': 'x' });
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games } }).afe } });
	expect(await screen.findByText(/No pictures of empty yet\. Ask the assistant to take screenshots/)).toBeTruthy();
	expect(screen.getByText(/No assets in empty yet/)).toBeTruthy();
	cleanup();
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games }, locale: 'fr' }).afe } });
	expect(await screen.findByText(/Pas encore d’images de empty\. Demandez à l’assistant/)).toBeTruthy();
	expect(screen.getByRole('button', { name: 'Parties affichées' })).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-033 a choice AFE could not keep still holds on the page, and says so', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games);
	const { afe, toasts } = fakeAfe({ folders: { g1: games }, noSave: true });
	render(GamesPage, { props: { afe } });
	await screen.findByText('5 assets');
	await u.click(part('Sprites'));
	await waitFor(() => expect(toasts).toHaveLength(1));
	expect(toasts[0]).toMatch(/could not save/);
	expect(part('Sprites').getAttribute('aria-expanded')).toBe('false');
});
