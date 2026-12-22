<script lang="ts">
	// The Dev chat info: how many assets the game has, and which ones their source spec has outdated.
	import { BaseAlert, BaseButton, BaseSpinner, type AfeContext } from '$afe';
	import { basename, countAssets, errorText, findGames, loadAssets, staleAssets, type Asset } from '../../core/assets.ts';
	import { actionMessage } from '../../core/prompts.ts';

	let { afe }: { props?: Record<string, unknown>; afe: AfeContext } = $props();

	let summary = $state<{ count: number; stale: { asset: Asset; game: string }[] } | null>(null);
	let failure = $state('');

	async function load() {
		try {
			const list = (path: string) => afe.files.list('chat', path);
			let count = 0;
			const stale: { asset: Asset; game: string }[] = [];
			for (const path of (await findGames(list)).games) {
				const loaded = await loadAssets(list, path);
				count += countAssets(loaded);
				for (const asset of staleAssets(loaded)) stale.push({ asset, game: basename(path) || afe.t('godot.assets.thisGame') });
			}
			summary = { count, stale };
		} catch (err) {
			failure = errorText(err, afe.t);
		}
	}
	$effect(() => void load());

	// AFE versions with `confirmSend` show the message and the chat to send it to first; older ones send at once.
	const confirmSend = $derived((afe as { confirmSend?: AfeContext['confirmSend'] }).confirmSend);

	function regenerate({ asset, game }: { asset: Asset; game: string }) {
		const { text, note } = actionMessage(afe.t, 'regenerate', asset, game, '');
		if (confirmSend) void confirmSend.call(afe, text, { note });
		else void afe.send(text, { note });
	}
</script>

<div class="chip">
	{#if failure}
		<BaseAlert tone="danger">{failure}</BaseAlert>
	{:else if !summary}
		<BaseSpinner />
	{:else if summary.count === 0}
		<p class="muted">{afe.t('godot.assets.chip.none')}</p>
	{:else}
		<p>{afe.t('godot.assets.chip.summary', { count: summary.count })}</p>
		{#if summary.stale.length}
			<BaseAlert tone="warning" title={afe.t('godot.assets.chip.staleTitle', { count: summary.stale.length })}>
				<ul>
					{#each summary.stale as item (item.asset.path)}
						<li>
							<span>{item.asset.name}</span>
							<BaseButton
								size="sm"
								variant="ghost"
								label={`${afe.t('godot.assets.actions.regenerate')}: ${item.asset.name}`}
								icon="refresh-cw"
								onclick={() => regenerate(item)}
							/>
						</li>
					{/each}
				</ul>
			</BaseAlert>
		{:else}
			<p class="muted">{afe.t('godot.assets.chip.allFresh')}</p>
		{/if}
	{/if}
</div>

<style>
	.chip {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		color: var(--afe-fg);
	}
	p {
		margin: 0;
	}
	.muted {
		color: var(--afe-muted);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
</style>
