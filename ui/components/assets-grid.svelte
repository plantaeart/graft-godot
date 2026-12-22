<script lang="ts">
	// The assets of one game, by group, each with a preview. The one grid every placement of the module uses.
	import { BaseAlert, BaseButton, BaseSpinner, type AfeContext } from '$afe';
	import type { Snippet } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ask } from '../../core/ask.ts';
	import { manyMessage, type Action } from '../../core/prompts.ts';
	import { countAssets, errorText, loadAssets, staleAssets, type Asset, type Loaded } from '../../core/assets.ts';
	import AssetCard from './asset-card.svelte';

	// `picker` (the list of games) takes the place of the game's name in the header; `actions` come after the grid's own; `location` is the game's whole path.
	let {
		afe,
		root,
		folder,
		game,
		name,
		location,
		picker,
		actions
	}: { afe: AfeContext; root: string; folder: string; game: string; name: string; location?: string; picker?: Snippet; actions?: Snippet } = $props();

	let loaded = $state<Loaded | null>(null);
	let failure = $state('');
	let loading = $state(false);
	let seq = 0;

	async function load() {
		const mine = ++seq;
		loading = true;
		try {
			const result = await loadAssets((path) => afe.files.list(root, path), game, (path) => afe.files.read(root, path));
			if (mine === seq) [loaded, failure] = [result, ''];
		} catch (err) {
			if (mine === seq) [loaded, failure] = [null, errorText(err, afe.t)];
		} finally {
			if (mine === seq) loading = false;
		}
	}
	const all = $derived(loaded ? loaded.groups.flatMap((g) => g.assets) : []);
	const stale = $derived(loaded ? staleAssets(loaded) : []);
	const selected = new SvelteSet<string>();
	/** A selected file that is gone after a refresh is no longer counted. */
	const picked = $derived(all.filter((a) => selected.has(a.path)));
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

	$effect(() => {
		void [root, game];
		selected.clear();
		void load();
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
			{@render actions?.()}
			<BaseButton variant="ghost" size="sm" icon="refresh-cw" label={afe.t('godot.assets.refresh')} onclick={load} />
		</div>
	</div>
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if !loaded}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else}
		{#if loaded.truncated}<BaseAlert tone="info">{afe.t('godot.assets.truncated')}</BaseAlert>{/if}
		{#if picked.length}
			<div class="tools selection" role="group" aria-label={afe.t('godot.assets.select.bar')}>
				<span role="status">{afe.t('godot.assets.select.count', { count: picked.length })}</span>
				<span class="grow"></span>
				<BaseButton size="sm" disabled={!remakable.length} onclick={() => act('regenerate', remakable)}>
					{afe.t('godot.assets.select.regenerate', { count: remakable.length })}
				</BaseButton>
				<BaseButton size="sm" onclick={() => act('tweak', picked)}>{afe.t('godot.assets.select.tweak')}</BaseButton>
				<BaseButton size="sm" onclick={() => act('use', picked)}>{afe.t('godot.assets.select.use')}</BaseButton>
				<BaseButton size="sm" variant="ghost" onclick={() => selected.clear()}>{afe.t('godot.assets.select.clear')}</BaseButton>
			</div>
		{/if}
		{#each loaded.groups as group (group.id)}
			<section aria-label={afe.t(`godot.assets.groups.${group.id}`)}>
				<h4>{afe.t(`godot.assets.groups.${group.id}`)} <span class="muted">({group.assets.length})</span></h4>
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
			</section>
		{:else}
			<p class="muted">{afe.t('godot.assets.noAssets', { game: name })}</p>
		{/each}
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
	h3,
	h4 {
		margin: 0;
		color: var(--afe-fg);
	}
	.muted {
		color: var(--afe-muted);
		font-weight: normal;
	}
	section {
		display: flex;
		flex-direction: column;
		gap: var(--afe-space-3);
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--afe-space-4);
	}
</style>
