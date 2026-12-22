<script lang="ts">
	// Finds the games in the granted folders (`granted`) or in the open chat's project (`chat`), lets the user pick one and shows its grid.
	import { BaseAlert, BaseButton, BaseSelect, BaseSpinner, type AfeContext } from '$afe';
	import { basename, errorText, findGames, grantedRoots } from '../../core/assets.ts';
	import AssetsGrid from './assets-grid.svelte';

	let { afe, source }: { afe: AfeContext; source: 'granted' | 'chat' } = $props();

	// AFE versions that can open the Graft's folder dialog from a module give `files.request`; older ones do not.
	const request = $derived((afe.files as { request?: () => Promise<void> }).request);

	type Game = { key: string; root: string; folder: string; path: string; name: string };
	let games = $state<Game[] | null>(null);
	let noRoot = $state(false);
	let failure = $state('');
	let picked = $state('');
	let searched = $state('');
	/** The granted folders that hold no game: a game folder is one with a project.godot at its root. */
	let withoutGame = $state<string[]>([]);

	async function discover() {
		try {
			const all = await afe.files.roots();
			const roots = source === 'chat' ? all.filter((r) => r.id === 'chat') : grantedRoots(all);
			noRoot = roots.length === 0;
			searched = roots.map((r) => r.label).join(', ');
			const found: Game[] = [];
			const none: string[] = [];
			for (const r of roots) {
				const { games: paths } = await findGames((path) => afe.files.list(r.id, path));
				if (!paths.length) none.push(r.label);
				for (const path of paths) {
					found.push({ key: `${r.id}:${path}`, root: r.id, folder: r.label, path, name: basename(path) || r.label });
				}
			}
			withoutGame = none;
			games = found;
			picked = found[0]?.key ?? '';
		} catch (err) {
			failure = errorText(err, afe.t);
		}
	}
	$effect(() => void discover());

	async function addFolder() {
		await request?.call(afe.files);
		games = null;
		failure = '';
		await discover();
	}
	const current = $derived(games?.find((g) => g.key === picked));
</script>

<div class="browser">
	{#if source === 'granted' && games !== null}
		<div class="add">
			{#if request}
				<BaseButton icon="plus" size="sm" onclick={() => void addFolder()}>{afe.t('godot.assets.addFolder')}</BaseButton>
			{:else}
				<p class="muted">{afe.t('godot.assets.addHint')}</p>
			{/if}
		</div>
	{/if}
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if games === null}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else if noRoot}
		<BaseAlert tone="info">
			{afe.t(source === 'chat' ? 'godot.assets.noChat' : request ? 'godot.assets.noGrantAsk' : 'godot.assets.noGrant')}
		</BaseAlert>
		{#if source === 'granted' && request}
			<div class="add">
				<BaseButton icon="folder-open" onclick={() => void addFolder()}>{afe.t('godot.assets.chooseFolder')}</BaseButton>
			</div>
		{/if}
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
		{#if source === 'granted' && withoutGame.length}
			<BaseAlert tone="info">{afe.t('godot.assets.noProject', { folders: withoutGame.join(', ') })}</BaseAlert>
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
		margin: 0;
	}
	.add {
		display: flex;
		align-items: center;
		justify-content: flex-end;
	}
</style>
