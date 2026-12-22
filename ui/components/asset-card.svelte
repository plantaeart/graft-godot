<script lang="ts">
	// One asset: its preview, how it was made (the source spec, read only) and the actions that ask the assistant.
	import { BaseActionMenuButton, BaseBadge, BaseCheckbox, MediaView, type AfeContext } from '$afe';
	import { ask } from '../../core/ask.ts';
	import { errorText, type Asset } from '../../core/assets.ts';
	import { actionMessage, regenerateKey, type Action } from '../../core/prompts.ts';

	// `onselect` given (the grid): the card has a box to select it with others.
	let {
		afe,
		root,
		folder,
		game,
		asset,
		selected = false,
		onselect
	}: {
		afe: AfeContext;
		root: string;
		folder: string;
		game: string;
		asset: Asset;
		selected?: boolean;
		onselect?: (on: boolean) => void;
	} = $props();

	let spec = $state<string | null>(null);
	let specError = $state('');
	const items = $derived([
		...(asset.source ? [{ value: 'regenerate', name: afe.t(`godot.assets.actions.${regenerateKey(asset)}`) }] : []),
		{ value: 'tweak', name: afe.t('godot.assets.actions.tweak') },
		{ value: 'use', name: afe.t('godot.assets.actions.use') }
	]);

	const act = (action: string) => void ask(afe, actionMessage(afe.t, action as Action, asset, game, folder));

	// The spec is read when the section is first opened, never written.
	async function opened(event: Event) {
		if (!(event.currentTarget as HTMLDetailsElement).open || spec !== null || !asset.source) return;
		try {
			spec = await afe.files.read(root, asset.source.path);
			specError = '';
		} catch (err) {
			specError = errorText(err, afe.t);
		}
	}
</script>

<article class="card" class:selected aria-label={asset.name}>
	<MediaView
		file={{ path: asset.path, name: asset.name, kind: asset.kind, size: asset.size }}
		src={afe.files.url(root, asset.path)}
		compact
	/>
	{#if asset.stale}<div class="stale"><BaseBadge tone="warning">{afe.t('godot.assets.stale')}</BaseBadge></div>{/if}
	<div class="foot" class:selectable={onselect}>
		{#if onselect}
			<div class="pick">
				<BaseCheckbox plain hideLabel label={afe.t('godot.assets.select.one', { name: asset.name })} checked={selected} onchange={onselect} />
			</div>
		{/if}
		<details ontoggle={opened}>
			<summary>{afe.t('godot.assets.howMade')}</summary>
			<div class="how">
				{#if !asset.source}
					<p class="muted">{afe.t('godot.assets.noSource')}</p>
				{:else if specError}
					<p class="muted" role="alert">{specError}</p>
				{:else if spec !== null}
					<pre aria-label={asset.source.path}>{spec}</pre>
				{/if}
			</div>
		</details>
		<div class="menu">
			<BaseActionMenuButton
				variant="ghost"
				label={afe.t('godot.assets.actions.label', { name: asset.name })}
				menuLabel={afe.t('godot.assets.actions.menu')}
				{items}
				onselect={act}
				size="sm"
			/>
		</div>
	</div>
</article>

<style>
	.card {
		display: flex;
		flex-direction: column;
		min-width: 0;
		background: var(--afe-glass-fill);
		border: 1px solid var(--afe-glass-edge-soft);
		border-radius: var(--afe-radius-lg);
	}
	.selected {
		border-color: var(--afe-glass-edge-strong);
	}
	/* The card is the one box: AFE's preview drops its own. */
	.card :global(figure) {
		background: none;
		border: 0;
		box-shadow: none;
	}
	.stale {
		padding: 0 var(--afe-space-3) var(--afe-space-1);
	}
	/* A long badge wraps instead of leaving a narrow card. */
	.stale :global(span) {
		white-space: normal;
	}
	/* The box and the menu sit on the two ends of the summary's line, so the opened spec has the whole width of the card. */
	.foot {
		--end: 2.5rem;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		padding: 0 var(--afe-space-1) var(--afe-space-1);
	}
	details {
		grid-area: 1 / 1 / 2 / -1;
		min-width: 0;
	}
	.pick,
	.menu {
		position: relative;
		grid-row: 1;
	}
	.pick {
		grid-column: 1;
	}
	.menu {
		grid-column: 3;
	}
	summary {
		/* 0.4rem: the padding of AFE's own checkbox, so the box and the text share one line. */
		padding: 0.4rem var(--end) 0.4rem var(--afe-space-2);
		border-radius: var(--afe-radius);
		cursor: pointer;
		color: var(--afe-muted);
		font-size: var(--afe-text-sm);
	}
	summary:focus-visible {
		outline-offset: -2px;
	}
	.selectable summary {
		padding-inline-start: var(--end);
	}
	.how {
		padding: var(--afe-space-1) var(--afe-space-2) var(--afe-space-2);
	}
	.muted {
		color: var(--afe-muted);
		font-size: var(--afe-text-sm);
		margin: 0;
		overflow-wrap: anywhere;
	}
	pre {
		margin: 0;
		padding: var(--afe-space-2) var(--afe-space-3);
		max-height: 14rem;
		overflow: auto;
		background: var(--afe-surface-2);
		border-radius: var(--afe-radius);
		color: var(--afe-fg);
		font-size: var(--afe-text-sm);
	}
	/* AFE's buttons and boxes grow to 44px for a finger: the line between them follows. */
	@media (pointer: coarse) {
		.foot {
			--end: 3rem;
		}
		summary {
			padding-block: var(--afe-space-3);
		}
	}
</style>
