<script lang="ts">
	// The "Shown parts" menu: every part of the game with its count, ticked when it shows.
	import { BaseButton, BaseCheckbox, BasePopover, type AfeContext } from '$afe';

	let {
		afe,
		parts,
		hidden,
		onshow
	}: {
		afe: AfeContext;
		parts: { id: string; title: string; count: number | string }[];
		hidden: { has: (id: string) => boolean };
		onshow: (id: string, on: boolean) => void;
	} = $props();
	const id = $props.id();
	let anchor = $state<HTMLElement>();
</script>

<span bind:this={anchor}>
	<BaseButton size="sm" icon="eye" popovertarget={id}>{afe.t('godot.assets.parts.shown')}</BaseButton>
</span>
<BasePopover {id} label={afe.t('godot.assets.parts.shown')} {anchor} placement="auto" align="start">
	<div class="parts">
		{#each parts as part (part.id)}
			<BaseCheckbox plain label="{part.title} ({part.count})" checked={!hidden.has(part.id)} onchange={(on) => onshow(part.id, on)} />
		{/each}
	</div>
</BasePopover>

<style>
	.parts {
		display: flex;
		flex-direction: column;
	}
</style>
