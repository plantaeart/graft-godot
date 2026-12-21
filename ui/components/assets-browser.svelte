<script lang="ts">
	// Finds the games in the granted folders (`granted`) or in the open chat's project (`chat`), lets the user pick one and shows its grid.
	import { BaseAlert, BaseSelect, BaseSpinner, type AfeContext } from '$afe';
	import { basename, errorText, findGames, grantedRoots } from '../../core/assets.ts';
	import AssetsGrid from './assets-grid.svelte';

	let { afe, source }: { afe: AfeContext; source: 'granted' | 'chat' } = $props();

	type Game = { key: string; root: string; folder: string; path: string; name: string };
	let games = $state<Game[] | null>(null);
	let noRoot = $state(false);
	let failure = $state('');
	let picked = $state('');
	let searched = $state('');

	async function discover() {
		try {
			const all = await afe.files.roots();
			const roots = source === 'chat' ? all.filter((r) => r.id === 'chat') : grantedRoots(all);
			noRoot = roots.length === 0;
			searched = roots.map((r) => r.label).join(', ');
			const found: Game[] = [];
			for (const r of roots) {
				const { games: paths } = await findGames((path) => afe.files.list(r.id, path));
				for (const path of paths) {
					found.push({ key: `${r.id}:${path}`, root: r.id, folder: r.label, path, name: basename(path) || r.label });
				}
			}
			games = found;
			picked = found[0]?.key ?? '';
		} catch (err) {
			failure = errorText(err, afe.t);
		}
	}
	$effect(() => void discover());
	const current = $derived(games?.find((g) => g.key === picked));
</script>

<div class="browser">
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if games === null}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else if noRoot}
		<BaseAlert tone="info">{afe.t(source === 'chat' ? 'godot.assets.noChat' : 'godot.assets.noGrant')}</BaseAlert>
	{:else if games.length === 0}
		<BaseAlert tone="info">{afe.t('godot.assets.noGames', { folder: searched })}</BaseAlert>
	{:else}
		{#if games.length > 1}
			<BaseSelect
				label={afe.t('godot.assets.game')}
				options={games.map((g) => ({ value: g.key, label: g.name }))}
				bind:value={picked}
			/>
		{/if}
		{#if current}
			<AssetsGrid {afe} root={current.root} folder={current.folder} game={current.path} name={current.name} />
		{/if}
	{/if}
</div>

<style>
	.browser {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 1rem;
		height: 100%;
		min-height: 0;
		overflow: auto;
		box-sizing: border-box;
	}
	.muted {
		color: var(--afe-muted);
	}
</style>
