<script lang="ts">
	// The assets of one game, by part, each with a preview, then the pictures the assistant took of it. The one grid every placement of the module uses.
	import { BaseAlert, BaseButton, BaseSpinner, type AfeContext } from '$afe';
	import { untrack, type Snippet } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ask } from '../../core/ask.ts';
	import { manyMessage, type Action } from '../../core/prompts.ts';
	import { countAssets, errorText, loadAssets, staleAssets, type Asset, type Loaded } from '../../core/assets.ts';
	import { loadShots, type Shots } from '../../core/shots.ts';
	import { parseView, SHOTS_PART, VIEW_COLLECTION, viewKey } from '../../core/view.ts';
	import AssetCard from './asset-card.svelte';
	import AssetPart from './asset-part.svelte';
	import PartsMenu from './parts-menu.svelte';
	import ShotCard from './shot-card.svelte';

	// `picker` (the list of games) takes the place of the game's name in the header; `location` is the game's whole path; `turn` grows when a reply ends, to read the files again.
	let {
		afe,
		root,
		folder,
		game,
		name,
		location,
		turn = 0,
		picker
	}: { afe: AfeContext; root: string; folder: string; game: string; name: string; location?: string; turn?: number; picker?: Snippet } = $props();

	let loaded = $state<(Loaded & { shots: Shots }) | null>(null);
	let failure = $state('');
	let loading = $state(false);
	let seq = 0;

	/** The parts the user folded or hid, as kept for the game shown (`kept`: which game, and the key of its row). */
	const folded = new SvelteSet<string>();
	const hidden = new SvelteSet<string>();
	let kept = { place: '', key: '' };
	let saving = Promise.resolve();

	async function load() {
		const mine = ++seq;
		loading = true;
		const list = (path: string) => afe.files.list(root, path);
		const read = (path: string) => afe.files.read(root, path);
		const place = location ?? `${root}:${game}`;
		try {
			const [assets, shots, view] = await Promise.all([
				loadAssets(list, game, read),
				loadShots(list, game),
				kept.place === place ? null : loadView(read, place)
			]);
			if (mine !== seq) return;
			if (view) {
				kept = { place, key: view.key };
				folded.clear();
				hidden.clear();
				for (const id of view.folded) folded.add(id);
				for (const id of view.hidden) hidden.add(id);
			}
			[loaded, failure] = [{ ...assets, shots }, ''];
		} catch (err) {
			if (mine === seq) [loaded, failure] = [null, errorText(err, afe.t)];
		} finally {
			if (mine === seq) loading = false;
		}
	}
	async function loadView(read: (path: string) => Promise<string>, place: string) {
		const key = await viewKey(read, game, place);
		const row = await afe.data.get(VIEW_COLLECTION, key).catch(() => null);
		return { key, ...parseView(row?.value) };
	}
	/** One write after the other, so the last choice is the one kept. */
	function keep() {
		const [key, value] = [kept.key, { folded: [...folded], hidden: [...hidden] }];
		saving = saving
			.then(() => afe.data.put(VIEW_COLLECTION, key, value))
			.catch(() => afe.toast(afe.t('godot.assets.parts.notKept'), { tone: 'warning' }));
	}
	function put(ids: SvelteSet<string>, id: string, on: boolean) {
		if (on) ids.add(id);
		else ids.delete(id);
		keep();
	}
	function foldAll(on: boolean) {
		for (const id of foldable) {
			if (on) folded.add(id);
			else folded.delete(id);
		}
		keep();
	}
	function showAll() {
		hidden.clear();
		keep();
	}
	const shotsPart = (dir: string) => `${SHOTS_PART}/${dir}`;
	const parts = $derived(
		loaded
			? [
					...loaded.groups.map((g) => ({ id: g.id as string, title: afe.t(`godot.assets.groups.${g.id}`), count: g.assets.length })),
					{ id: SHOTS_PART, title: afe.t('godot.assets.groups.screenshots'), count: `${loaded.shots.count}${loaded.shots.truncated ? '+' : ''}` }
				]
			: []
	);
	const hiddenParts = $derived(parts.filter((p) => hidden.has(p.id)).length);
	const foldable = $derived([
		...parts.filter((p) => !hidden.has(p.id)).map((p) => p.id),
		...(loaded && !hidden.has(SHOTS_PART) ? loaded.shots.folders.map((f) => shotsPart(f.dir)) : [])
	]);

	/** The parts that show: a hidden part's assets are never selected, counted or sent; a folded part's are. */
	const groups = $derived(loaded ? loaded.groups.filter((g) => !hidden.has(g.id)) : []);
	const all = $derived(groups.flatMap((g) => g.assets));
	const stale = $derived(all.filter((a) => a.stale));
	const hiddenStale = $derived(loaded ? staleAssets(loaded).length - stale.length : 0);
	const selected = new SvelteSet<string>();
	/** A selected file that is gone after a refresh is no longer counted. */
	const picked = $derived(all.filter((a) => selected.has(a.path)));
	const pickedFolded = $derived(picked.filter((a) => a.group && folded.has(a.group)).length);
	/** Only an asset with a source spec can be made again. */
	const remakable = $derived(picked.filter((a) => a.source));

	function choose(assets: Asset[]) {
		selected.clear();
		for (const a of assets) selected.add(a.path);
	}
	async function act(action: Action, assets: Asset[]) {
		if (await ask(afe, manyMessage(afe.t, action, assets, name, folder))) selected.clear();
	}
	function regenerateStale() {
		choose(stale);
		void act('outdated', stale);
	}

	const gameAt = $derived(`${root}:${game}`);
	let shownAt = '';
	$effect(() => {
		void turn;
		const next = gameAt;
		untrack(() => {
			// The assets of the game before never show under the name of this one; a refresh of the same game keeps what is selected.
			if (next !== shownAt) {
				shownAt = next;
				selected.clear();
				loaded = null;
			}
			void load();
		});
	});
</script>

<div class="grid-wrap">
	<div class="head">
		<div class="game">
			{#if picker}{@render picker()}{:else}<h3>{name}</h3>{/if}
			{#if loaded}<span class="muted">{afe.t('godot.assets.count', { count: countAssets(loaded) })}</span>{/if}
		</div>
		{#if location}<div class="path muted">{location}</div>{/if}
		<div class="tools">
			{#if stale.length}
				<BaseButton size="sm" onclick={regenerateStale}>
					{afe.t('godot.assets.select.outdated', { count: stale.length })}
				</BaseButton>
			{/if}
			{#if picked.length < all.length}
				<BaseButton size="sm" onclick={() => choose(all)}>{afe.t('godot.assets.select.all')}</BaseButton>
			{/if}
			<BaseButton variant="ghost" size="sm" icon="refresh-cw" label={afe.t('godot.assets.refresh')} onclick={load} />
		</div>
	</div>
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if !loaded}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else}
		<div class="tools">
			<PartsMenu {afe} {parts} {hidden} onshow={(id, on) => put(hidden, id, !on)} />
			<BaseButton size="sm" onclick={() => foldAll(true)}>{afe.t('godot.assets.parts.foldAll')}</BaseButton>
			<BaseButton size="sm" onclick={() => foldAll(false)}>{afe.t('godot.assets.parts.unfoldAll')}</BaseButton>
			{#if hiddenParts}
				<span class="muted">
					{afe.t('godot.assets.parts.hidden', { count: hiddenParts })}
					{#if hiddenStale}{afe.t('godot.assets.parts.hiddenOutdated', { count: hiddenStale })}{/if}
				</span>
				<BaseButton variant="quiet" size="sm" onclick={showAll}>{afe.t('godot.assets.parts.showAll')}</BaseButton>
			{/if}
		</div>
		{#if loaded.truncated}<BaseAlert tone="info">{afe.t('godot.assets.truncated')}</BaseAlert>{/if}
		{#if picked.length}
			<div class="tools selection" role="group" aria-label={afe.t('godot.assets.select.bar')}>
				<span role="status">
					{pickedFolded
						? afe.t('godot.assets.select.countFolded', { count: picked.length, folded: pickedFolded })
						: afe.t('godot.assets.select.count', { count: picked.length })}
				</span>
				<span class="grow"></span>
				<BaseButton size="sm" disabled={!remakable.length} onclick={() => act('regenerate', remakable)}>
					{afe.t('godot.assets.select.regenerate', { count: remakable.length })}
				</BaseButton>
				<BaseButton size="sm" onclick={() => act('tweak', picked)}>{afe.t('godot.assets.select.tweak')}</BaseButton>
				<BaseButton size="sm" onclick={() => act('use', picked)}>{afe.t('godot.assets.select.use')}</BaseButton>
				<BaseButton size="sm" variant="ghost" onclick={() => selected.clear()}>{afe.t('godot.assets.select.clear')}</BaseButton>
			</div>
		{/if}
		{#each groups as group (group.id)}
			<AssetPart
				title={afe.t(`godot.assets.groups.${group.id}`)}
				count={group.assets.length}
				folded={folded.has(group.id)}
				onfold={() => put(folded, group.id, !folded.has(group.id))}
			>
				<div class="cards">
					{#each group.assets as asset (asset.path)}
						<AssetCard
							{afe}
							{root}
							{folder}
							game={name}
							{asset}
							selected={selected.has(asset.path)}
							onselect={(on) => (on ? selected.add(asset.path) : selected.delete(asset.path))}
						/>
					{/each}
				</div>
			</AssetPart>
		{/each}
		{#if !loaded.groups.length}<p class="muted">{afe.t('godot.assets.noAssets', { game: name })}</p>{/if}
		{#if !hidden.has(SHOTS_PART)}
			{@const { shots } = loaded}
			<AssetPart
				title={afe.t('godot.assets.groups.screenshots')}
				count={parts[parts.length - 1].count}
				folded={folded.has(SHOTS_PART)}
				onfold={() => put(folded, SHOTS_PART, !folded.has(SHOTS_PART))}
			>
				{#if shots.truncated}<p class="muted">{afe.t('godot.assets.shots.truncated', { count: shots.count })}</p>{/if}
				{#if shots.unlisted.length}
					<BaseAlert tone="warning">{afe.t('godot.assets.shots.unlisted', { folders: shots.unlisted.join(', ') })}</BaseAlert>
				{/if}
				{#each shots.folders as { dir, shots: pictures } (dir)}
					<AssetPart
						sub
						title={dir || afe.t('godot.assets.shots.noFolder')}
						count={pictures.length}
						folded={folded.has(shotsPart(dir))}
						onfold={() => put(folded, shotsPart(dir), !folded.has(shotsPart(dir)))}
					>
						<div class="cards">
							{#each pictures as shot (shot.path)}<ShotCard {afe} {root} {folder} game={name} {shot} />{/each}
						</div>
					</AssetPart>
				{:else}
					{#if !shots.unlisted.length}<p class="muted">{afe.t('godot.assets.shots.none', { game: name })}</p>{/if}
				{/each}
			</AssetPart>
		{/if}
	{/if}
</div>

<style>
	.grid-wrap {
		display: flex;
		flex-direction: column;
		gap: var(--afe-space-5);
	}
	.head,
	.game,
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--afe-space-2);
	}
	.head {
		justify-content: space-between;
	}
	.game {
		column-gap: var(--afe-space-3);
		min-width: 0;
		overflow-wrap: anywhere;
	}
	/* A row of its own under the header, never cropped; on a phone the actions wrap, and it stays right under the game. */
	.path {
		flex: 0 0 100%;
		order: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	@media (max-width: 640px) {
		.path {
			order: 0;
		}
	}
	/* The actions stay in reach while a long grid scrolls. */
	.selection {
		position: sticky;
		top: 0;
		z-index: 1;
		padding: var(--afe-space-2) var(--afe-space-3);
		background: var(--afe-surface-2);
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
	}
	.grow {
		flex: 1;
	}
	h3 {
		margin: 0;
		color: var(--afe-fg);
	}
	.muted {
		margin: 0;
		color: var(--afe-muted);
		font-weight: normal;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--afe-space-4);
	}
</style>
