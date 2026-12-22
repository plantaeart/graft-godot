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

<article class="card" aria-label={asset.name}>
	<MediaView
		file={{ path: asset.path, name: asset.name, kind: asset.kind, size: asset.size }}
		src={afe.files.url(root, asset.path)}
		compact
	/>
	<div class="bar">
		{#if onselect}
			<BaseCheckbox plain hideLabel label={afe.t('godot.assets.select.one', { name: asset.name })} checked={selected} onchange={onselect} />
		{/if}
		{#if asset.stale}<BaseBadge tone="warning">{afe.t('godot.assets.stale')}</BaseBadge>{/if}
		<span class="grow"></span>
		<BaseActionMenuButton
			label={afe.t('godot.assets.actions.label', { name: asset.name })}
			menuLabel={afe.t('godot.assets.actions.menu')}
			{items}
			onselect={act}
			size="sm"
		/>
	</div>
	<details class="how" ontoggle={opened}>
		<summary>{afe.t('godot.assets.howMade')}</summary>
		{#if !asset.source}
			<p class="muted">{afe.t('godot.assets.noSource')}</p>
		{:else if specError}
			<p class="muted" role="alert">{specError}</p>
		{:else if spec !== null}
			<pre aria-label={asset.source.path}>{spec}</pre>
		{/if}
	</details>
</article>

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.grow {
		flex: 1;
	}
	.how summary {
		cursor: pointer;
		color: var(--afe-muted);
		font-size: var(--afe-text-sm);
	}
	.muted {
		color: var(--afe-muted);
		font-size: var(--afe-text-sm);
		margin: 0.25rem 0 0;
	}
	pre {
		margin: 0.25rem 0 0;
		padding: 0.5rem 0.75rem;
		max-height: 14rem;
		overflow: auto;
		background: var(--afe-surface-2);
		border: 1px solid var(--afe-border);
		border-radius: var(--afe-radius);
		color: var(--afe-fg);
		font-size: var(--afe-text-sm);
	}
</style>
