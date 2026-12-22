<script lang="ts">
	// Finds the games in the granted folders (`granted`) or in the open chat's project (`chat`), lets the user pick one and shows its grid.
	import { BaseAlert, BaseButton, BaseSelect, BaseSpinner, type AfeContext } from '$afe';
	import { basename, errorText, findGames, grantedRoots, join, statusOf } from '../../core/assets.ts';
	import AssetsGrid from './assets-grid.svelte';

	let { afe, source }: { afe: AfeContext; source: 'granted' | 'chat' } = $props();

	// AFE versions that can open the Graft's folder dialog from a module give `files.request`; older ones do not.
	const request = $derived((afe.files as { request?: () => Promise<void> }).request);

	/** `where`: what tells it from another game of the same name; `location`: its whole path, to show only (older AFE versions give none). */
	type Game = { key: string; root: string; folder: string; path: string; name: string; where: string; location?: string };
	let games = $state<Game[] | null>(null);
	let noRoot = $state(false);
	let failure = $state('');
	let picked = $state('');
	/** The granted folders that hold no game: a game folder is one with a project.godot at its root. */
	let withoutGame = $state<string[]>([]);
	/** One line per folder that could not be read (gone, offline): the others still show their games. */
	let unreadable = $state<string[]>([]);

	/** `known`: the games shown before a folder was asked for; one that is not among them is the new one, and is shown. */
	async function discover(known?: Game[] | null) {
		try {
			// AFE versions that name a granted folder give `folder`; on older ones its label stands in.
			const all: { id: string; label: string; folder?: string; path?: string }[] = await afe.files.roots();
			const roots = source === 'chat' ? all.filter((r) => r.id === 'chat') : grantedRoots(all);
			noRoot = roots.length === 0;
			const found: Game[] = [];
			const none: string[] = [];
			const failed: string[] = [];
			for (const r of roots) {
				const folder = r.folder ?? r.label;
				const sep = r.path?.includes('/') ? '/' : '\\';
				let paths: string[];
				try {
					paths = (await findGames((path) => afe.files.list(r.id, path))).games;
				} catch (err) {
					failed.push(
						statusOf(err) === '404'
							? afe.t('godot.assets.folderGone', { folder })
							: `${folder}: ${errorText(err, afe.t)}`
					);
					continue;
				}
				if (!paths.length) none.push(folder);
				for (const path of paths) {
					const location = r.path && path ? [r.path.endsWith(sep) ? r.path.slice(0, -1) : r.path, ...path.split('/')].join(sep) : r.path;
					const where = location
						? location.slice(0, location.lastIndexOf(sep)) || sep
						: path
							? join(folder, ...path.split('/').slice(0, -1))
							: r.label;
					found.push({ key: `${r.id}:${path}`, root: r.id, folder, path, name: basename(path) || folder, where, location });
				}
			}
			withoutGame = none;
			unreadable = failed;
			games = found;
			const added = known && found.find((g) => !known.some((k) => k.key === g.key));
			picked = (added ?? found.find((g) => g.key === picked) ?? found[0])?.key ?? '';
		} catch (err) {
			failure = errorText(err, afe.t);
		}
	}
	$effect(() => void discover());

	async function addFolder() {
		await request?.call(afe.files);
		const known = games;
		games = null;
		failure = '';
		await discover(known);
	}
	const current = $derived(games?.find((g) => g.key === picked));
	/** Games of one name also say where they are, and get a number when that is the same too. */
	const options = $derived.by(() => {
		const all = games ?? [];
		const tied = (names: string[], name: string) => names.filter((n) => n === name).length > 1;
		const names = all.map((g) => g.name);
		const placed = all.map((g) => (tied(names, g.name) ? `${g.name} (${g.where})` : g.name));
		return all.map((g, i) => {
			const label = placed[i];
			return {
				value: g.key,
				label: tied(placed, label) ? `${label} ${placed.slice(0, i + 1).filter((n) => n === label).length}` : label,
				description: g.location
			};
		});
	});
</script>

{#snippet add()}
	{#if source === 'granted' && request}
		<BaseButton icon="plus" size="sm" onclick={() => void addFolder()}>{afe.t('godot.assets.addFolder')}</BaseButton>
	{/if}
{/snippet}
{#snippet picker()}
	<BaseSelect
		label={afe.t('godot.assets.game')}
		hideLabel
		{options}
		bind:value={picked}
	/>
{/snippet}

<div class="browser">
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if games === null}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else}
		{#if noRoot}
			<BaseAlert tone="info">
				{afe.t(source === 'chat' ? 'godot.assets.noChat' : request ? 'godot.assets.noGrantAsk' : 'godot.assets.noGrant')}
			</BaseAlert>
			{#if source === 'granted' && request}
				<div><BaseButton icon="folder-open" onclick={() => void addFolder()}>{afe.t('godot.assets.chooseFolder')}</BaseButton></div>
			{/if}
		{/if}
		{#each unreadable as line, i (i)}<BaseAlert tone="warning">{line}</BaseAlert>{/each}
		{#if current}
			<AssetsGrid
				{afe}
				root={current.root}
				folder={current.folder}
				game={current.path}
				name={current.name}
				location={current.location}
				picker={source === 'granted' || games.length > 1 ? picker : undefined}
				actions={add}
			/>
		{/if}
		{#if withoutGame.length && (source === 'granted' || !current)}
			<BaseAlert tone="info">
				{current
					? afe.t('godot.assets.noProject', { folders: withoutGame.join(', ') })
					: afe.t('godot.assets.noGames', { folder: withoutGame.join(', ') })}
			</BaseAlert>
		{/if}
		{#if !current && !noRoot}<div>{@render add()}</div>{/if}
		{#if source === 'granted' && !request}<p class="muted">{afe.t('godot.assets.addHint')}</p>{/if}
	{/if}
</div>

<style>
	/* `relative`: AFE hides a checkbox's name with `position: absolute`; held here it scrolls with the grid instead of stretching the page. */
	.browser {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--afe-space-4);
		height: 100%;
		min-height: 0;
		overflow: auto;
		padding-inline-end: var(--afe-space-2);
		box-sizing: border-box;
	}
	/* The width at which AFE lets a filled page scroll as a whole: the selection bar then sticks to the page. */
	@media (max-width: 640px) {
		.browser {
			overflow: visible;
			padding-inline-end: 0;
		}
	}
	.muted {
		color: var(--afe-muted);
		margin: 0;
	}
</style>
