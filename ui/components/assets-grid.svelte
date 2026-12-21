<script lang="ts">
	// The assets of one game, by group, each with a preview. The one grid every placement of the module uses.
	import { BaseAlert, BaseButton, BaseSpinner, type AfeContext } from '$afe';
	import { countAssets, errorText, loadAssets, type Loaded } from '../../core/assets.ts';
	import AssetCard from './asset-card.svelte';

	let { afe, root, folder, game, name }: { afe: AfeContext; root: string; folder: string; game: string; name: string } = $props();

	let loaded = $state<Loaded | null>(null);
	let failure = $state('');
	let loading = $state(false);
	let seq = 0;

	async function load() {
		const mine = ++seq;
		loading = true;
		try {
			const result = await loadAssets((path) => afe.files.list(root, path), game);
			if (mine === seq) [loaded, failure] = [result, ''];
		} catch (err) {
			if (mine === seq) [loaded, failure] = [null, errorText(err, afe.t)];
		} finally {
			if (mine === seq) loading = false;
		}
	}
	$effect(() => {
		void [root, game];
		void load();
	});
</script>

<div class="grid-wrap">
	<div class="head">
		<h3>{name}</h3>
		{#if loaded}<span class="muted">{afe.t('godot.assets.count', { count: countAssets(loaded) })}</span>{/if}
		<span class="grow"></span>
		<BaseButton variant="ghost" size="sm" icon="refresh-cw" label={afe.t('godot.assets.refresh')} onclick={load} />
	</div>
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if !loaded}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else}
		{#if loaded.truncated}<BaseAlert tone="info">{afe.t('godot.assets.truncated')}</BaseAlert>{/if}
		{#each loaded.groups as group (group.id)}
			<section aria-label={afe.t(`godot.assets.groups.${group.id}`)}>
				<h4>{afe.t(`godot.assets.groups.${group.id}`)} <span class="muted">({group.assets.length})</span></h4>
				<div class="cards">
					{#each group.assets as asset (asset.path)}
						<AssetCard {afe} {root} {folder} game={name} {asset} />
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
		gap: 1rem;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.75rem;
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
		gap: 0.75rem;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 1rem;
	}
</style>
