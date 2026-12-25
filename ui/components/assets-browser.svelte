<script lang="ts">
	// One folder at a time (the chat's project or a folder the user added): the user picks it, then a game inside it when it holds several.
	import { BaseAlert, BaseButton, BaseSelect, BaseSpinner, type AfeContext } from '$afe';
	import { untrack } from 'svelte';
	import { basename, errorText, findGames, join, shownRoots, statusOf, tellApart } from '../../core/assets.ts';
	import AssetsGrid from './assets-grid.svelte';

	let { afe }: { afe: AfeContext } = $props();

	// AFE versions that can open the Graft's folder dialog from a module give `files.request`; older ones do not.
	const request = $derived((afe.files as { request?: () => Promise<void> }).request);

	// AFE versions that name a granted folder give `folder`, and newer ones its `path` (to show only); on older ones the label stands in.
	type Root = { id: string; label: string; folder?: string; path?: string };
	let roots = $state<Root[] | null>(null);
	let picked = $state('');
	/** What the folder `id` holds; `failure` when it could not be read (gone, offline). */
	let scan = $state<{ id: string; games: string[]; failure: string; gone: boolean } | null>(null);
	/** The game picked in a folder that holds several. */
	let game = $state('');
	let failure = $state('');

	// Grows when a reply ends, which is when the assistant has changed files. A reply that runs does not hold the first load back.
	let ended = $state(0);
	$effect(() => {
		const reaction = afe.mascot().reaction;
		if (reaction && reaction.trigger !== 'working') ended = reaction.seq;
	});

	async function loadRoots() {
		try {
			const all: Root[] = shownRoots(await afe.files.roots());
			roots = all;
			if (!all.some((r) => r.id === picked)) picked = all[0]?.id ?? '';
			failure = '';
		} catch (err) {
			failure = errorText(err, afe.t);
		}
	}
	$effect(() => {
		void ended;
		untrack(() => void loadRoots());
	});

	const root = $derived(roots?.find((r) => r.id === picked));
	const folder = $derived(root ? (root.folder ?? root.label) : '');
	$effect(() => {
		const id = root?.id;
		if (!root || !id) return;
		let live = true;
		untrack(() => findGames((path) => afe.files.list(id, path))).then(
			({ games }) => {
				if (live) scan = { id, games, failure: '', gone: false };
			},
			(err) => {
				if (live) scan = { id, games: [], failure: errorText(err, afe.t), gone: statusOf(err) === '404' };
			}
		);
		return () => (live = false);
	});
	/** Null while the picked folder is being read: what another folder holds never shows under its name. */
	const found = $derived(scan?.id === picked ? scan : null);
	const current = $derived(found?.games.includes(game) ? game : found?.games[0]);

	const sep = $derived(root?.path?.includes('/') ? '/' : '\\');
	const location = $derived(
		root?.path && current ? [root.path.endsWith(sep) ? root.path.slice(0, -1) : root.path, ...current.split('/')].join(sep) : root?.path
	);
	const gameName = (path: string) => basename(path) || folder;

	const folderOptions = $derived.by(() => {
		const all = roots ?? [];
		const parent = (path: string) => path.slice(0, path.lastIndexOf(path.includes('/') ? '/' : '\\')) || path.slice(0, 1);
		const labels = tellApart(all.map((r) => ({ name: r.folder ?? r.label, where: r.path ? parent(r.path) : r.label })));
		return all.map((r, i) => ({ value: r.id, label: labels[i], description: r.path }));
	});
	const gameOptions = $derived.by(() => {
		const games = found?.games ?? [];
		const labels = tellApart(games.map((path) => ({ name: gameName(path), where: join(folder, ...path.split('/').slice(0, -1)) })));
		return games.map((path, i) => ({ value: path, label: labels[i] }));
	});

	async function addFolder() {
		const known = new Set(roots?.map((r) => r.id));
		await request?.call(afe.files);
		await loadRoots();
		picked = roots?.find((r) => !known.has(r.id))?.id ?? picked;
	}
</script>

{#snippet gamePicker()}
	<BaseSelect label={afe.t('godot.assets.game')} hideLabel options={gameOptions} bind:value={() => current ?? '', (v) => (game = v)} />
{/snippet}

<div class="browser">
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if roots === null}
		<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
	{:else}
		{#if !roots.length}
			<BaseAlert tone="info">{afe.t(request ? 'godot.assets.noGrantAsk' : 'godot.assets.noGrant')}</BaseAlert>
			{#if request}
				<div><BaseButton icon="folder-open" onclick={() => void addFolder()}>{afe.t('godot.assets.chooseFolder')}</BaseButton></div>
			{/if}
		{:else}
			<div class="bar">
				<BaseSelect label={afe.t('godot.assets.folder')} hideLabel options={folderOptions} bind:value={picked} />
				{#if request}
					<BaseButton icon="plus" size="sm" onclick={() => void addFolder()}>{afe.t('godot.assets.addFolder')}</BaseButton>
				{/if}
			</div>
			{#if !found}
				<p class="muted"><BaseSpinner /> {afe.t('godot.assets.loading')}</p>
			{:else if found.gone}
				<BaseAlert tone="warning">{afe.t('godot.assets.folderGone', { folder })}</BaseAlert>
			{:else if found.failure}
				<BaseAlert tone="danger">{folder}: {found.failure}</BaseAlert>
			{:else if current === undefined}
				<BaseAlert tone="info">{afe.t('godot.assets.noAssetsHere')}</BaseAlert>
			{:else}
				<AssetsGrid
					{afe}
					root={picked}
					{folder}
					game={current}
					name={gameName(current)}
					{location}
					turn={ended}
					picker={found.games.length > 1 ? gamePicker : undefined}
				/>
			{/if}
		{/if}
		{#if !request}<p class="muted">{afe.t('godot.assets.addHint')}</p>{/if}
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
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--afe-space-2);
	}
	.muted {
		color: var(--afe-muted);
		margin: 0;
	}
</style>
