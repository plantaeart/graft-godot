<script lang="ts">
	// One part of the grid: a title with its count that folds what is under it. A folded part draws nothing, so its previews are not loaded.
	import { BaseIcon } from '$afe';
	import type { Snippet } from 'svelte';

	// `sub`: a part inside a part (a folder of the pictures).
	let {
		title,
		count,
		folded,
		onfold,
		sub = false,
		children
	}: { title: string; count: number | string; folded: boolean; onfold: () => void; sub?: boolean; children: Snippet } = $props();
	const id = $props.id();
</script>

<section aria-label={title}>
	<svelte:element this={sub ? 'h5' : 'h4'}>
		<button type="button" aria-expanded={!folded} aria-controls={folded ? undefined : id} onclick={onfold}>
			<BaseIcon name={folded ? 'chevron-right' : 'chevron-down'} size={16} />
			<span>{title} <span class="muted">({count})</span></span>
		</button>
	</svelte:element>
	{#if !folded}<div {id} class="body">{@render children()}</div>{/if}
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: var(--afe-space-3);
		min-width: 0;
	}
	h4,
	h5 {
		margin: 0;
	}
	h4 {
		font-size: var(--afe-text-md);
	}
	h5 {
		padding-inline-start: var(--afe-space-4);
		font-size: var(--afe-text-sm);
	}
	button {
		display: flex;
		align-items: center;
		gap: var(--afe-space-2);
		width: 100%;
		padding: var(--afe-space-1) 0;
		border: 0;
		border-radius: var(--afe-radius);
		background: none;
		color: var(--afe-fg);
		font: inherit;
		text-align: start;
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	button:hover {
		background: var(--afe-glass-fill);
	}
	button:focus-visible {
		outline: 2px solid var(--afe-focus);
		outline-offset: 2px;
	}
	button > :global(svg) {
		flex: none;
		color: var(--afe-muted);
	}
	button > span {
		min-width: 0;
	}
	.muted {
		color: var(--afe-muted);
		font-weight: normal;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--afe-space-4);
		min-width: 0;
	}
	@media (pointer: coarse) {
		button {
			min-height: 44px;
		}
	}
</style>
