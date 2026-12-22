import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import AssetsAsset from '../../ui/components/assets-asset.svelte';
import AssetsChip from '../../ui/components/assets-chip.svelte';
import AssetsTool from '../../ui/components/assets-tool.svelte';
import GamesPage from '../../ui/components/games-page.svelte';
import { makeGame, tempRoot, write } from '../support/game.ts';
import { fakeAfe } from './fake-afe.ts';

const group = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name}`) });
const src = (el: HTMLElement) => el.getAttribute('src') ?? el.dataset.src;

test('T-GODOT-ASSETS-CMP-001 the Games page lists the assets of a game by group, with previews served by afe.files.url', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	const { afe } = fakeAfe({ folders: { g1: games }, labels: { g1: 'Games' } });
	render(GamesPage, { props: { afe } });
	await screen.findByRole('heading', { name: 'jump' });
	expect(await screen.findByText('5 assets')).toBeTruthy();
	expect(within(group('Sprites')).getByRole('img', { name: 'hero_idle.png' }).getAttribute('src')).toBe('/files/g1/jump/assets/sprites/hero_idle.png');
	expect(within(group('Tiles')).getByRole('img', { name: 'ground.png' })).toBeTruthy();
	expect(src(within(group('Sound effects')).getByText('coin.wav', { selector: 'figcaption' }).parentElement!.querySelector('audio')!)).toBe('/files/g1/jump/assets/audio/sfx/coin.wav');
	expect(within(group('Music')).getByText('theme.wav', { selector: 'figcaption' })).toBeTruthy();
	expect(src(within(group('Models')).getByRole('img', { name: 'crate.glb' }))).toBe('/files/g1/jump/assets/models/crate.glb');
	// Imports and other files are not assets; only the sheet whose spec is newer is flagged.
	expect(screen.queryByText(/\.import/)).toBeNull();
	expect(screen.getAllByText('source spec is newer')).toHaveLength(1);
	expect(within(screen.getByRole('article', { name: 'hero_idle.png' })).getByText('source spec is newer')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-002 several games get a picker; an empty game, no folder granted and a folder with no game each say so', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games, 'jump');
	write(games, { 'empty/project.godot': 'x' });
	const { afe } = fakeAfe({ folders: { g1: games } });
	render(GamesPage, { props: { afe } });
	await screen.findByRole('heading', { name: 'empty' });
	expect(await screen.findByText(/No assets in empty yet/)).toBeTruthy();
	await u.selectOptions(screen.getByRole('combobox', { name: 'Game' }), 'g1:jump');
	await screen.findByRole('heading', { name: 'jump' });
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
	expect(reads).toEqual([]);
	await u.click(within(coin).getByText('How it was made'));
	await waitFor(() => expect(within(coin).getByLabelText('jump/assets/source/coin.sfx.json').textContent).toContain('"pickupCoin"'));
	expect(reads).toEqual(['jump/assets/source/coin.sfx.json']);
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

test('T-GODOT-ASSETS-CMP-010 the chat info shows the count and warns about an outdated asset, with a regenerate button', async () => {
	const u = userEvent.setup();
	const project = tempRoot();
	makeGame(project, 'jump');
	const fake = fakeAfe({ folders: { chat: project }, chatId: 'c1' });
	render(AssetsChip, { props: { afe: fake.afe } });
	expect(await screen.findByText('5 assets in the game')).toBeTruthy();
	expect(screen.getByText('1 asset needs regenerating: its source spec is newer.')).toBeTruthy();
	await u.click(screen.getByRole('button', { name: 'Regenerate: hero_idle.png' }));
	expect(fake.asked[0].text).toBe('Regenerate the hero_idle.png asset of the game jump from its source spec, using the afe-godot-art skill, then import it again.');
});

test('T-GODOT-ASSETS-CMP-011 the chat info with up-to-date assets and with no game', async () => {
	const project = tempRoot();
	write(project, { 'project.godot': 'x', 'assets/audio/sfx/a.wav': 'RIFF', 'assets/source/a.sfx.json': '{}' }, { 'assets/audio/sfx/a.wav': 50, 'assets/source/a.sfx.json': 10 });
	const { unmount } = render(AssetsChip, { props: { afe: fakeAfe({ folders: { chat: project } }).afe } });
	expect(await screen.findByText('Every asset is up to date with its source spec.')).toBeTruthy();
	unmount();
	render(AssetsChip, { props: { afe: fakeAfe({ folders: { chat: tempRoot() } }).afe } });
	expect(await screen.findByText('No game assets yet.')).toBeTruthy();
});

test('T-GODOT-ASSETS-CMP-012 with an AFE that can ask for a folder, Add games folder asks and then lists the new game', async () => {
	const u = userEvent.setup();
	const games = tempRoot();
	makeGame(games, 'jump');
	let asked = 0;
	const folders: Record<string, string> = { g1: games };
	const { afe } = fakeAfe({
		folders,
		request: async () => {
			asked++;
			const more = tempRoot();
			makeGame(more, 'dash');
			folders.g2 = more;
		}
	});
	render(GamesPage, { props: { afe } });
	await screen.findByRole('heading', { name: 'jump' });
	await u.click(screen.getByRole('button', { name: 'Add games folder' }));
	await waitFor(() => expect(asked).toBe(1));
	await u.selectOptions(await screen.findByRole('combobox', { name: 'Game' }), 'g2:dash');
	await screen.findByRole('heading', { name: 'dash' });
});

test('T-GODOT-ASSETS-CMP-013 with an AFE that cannot ask yet, the page says how to add a game and shows no button', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	render(GamesPage, { props: { afe: fakeAfe({ folders: { g1: games } }).afe } });
	await screen.findByRole('heading', { name: 'jump' });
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
	await screen.findByRole('heading', { name: 'jump' });
});

test('T-GODOT-ASSETS-CMP-014 a granted folder that holds no game is named next to the games that were found', async () => {
	const games = tempRoot();
	makeGame(games, 'jump');
	const docs = tempRoot();
	write(docs, { 'notes/readme.txt': 'x' });
	const { afe } = fakeAfe({ folders: { g1: games, g2: docs }, labels: { g1: 'Games', g2: 'Docs' } });
	render(GamesPage, { props: { afe } });
	await screen.findByRole('heading', { name: 'jump' });
	expect(await screen.findByText('No Godot project in Docs. A game folder has a project.godot file at its root.')).toBeTruthy();
});
