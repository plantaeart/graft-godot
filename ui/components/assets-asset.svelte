<script lang="ts">
	// The chat block `afe:graft-godot/assets-asset`: one asset by `{ path, root? }`, with its preview and actions.
	import { BaseAlert, BaseSpinner, type AfeContext } from '$afe';
	import { basename, cleanPath, errorText, gameOf, loadAsset, type Asset } from '../../core/assets.ts';
	import AssetCard from './asset-card.svelte';

	let { props, afe }: { props: Record<string, unknown>; afe: AfeContext } = $props();

	const path = $derived(cleanPath(props?.path));
	const root = $derived(typeof props?.root === 'string' && props.root ? props.root : 'chat');
	let asset = $state<Asset | null>(null);
	let phase = $state<'loading' | 'missing' | 'failed'>('loading');
	let failure = $state('');
	let folder = $state('');

	$effect(() => {
		const [p, r] = [path, root];
		if (p === null) return;
		let live = true;
		phase = 'loading';
		asset = null;
		(async () => {
			try {
				const [found, roots] = await Promise.all([loadAsset((x) => afe.files.list(r, x), p, (x) => afe.files.read(r, x)), afe.files.roots()]);
				if (!live) return;
				const at: { label: string; folder?: string } | undefined = roots.find((x) => x.id === r);
				folder = at?.folder ?? at?.label ?? r;
				[asset, phase] = [found, found ? 'loading' : 'missing'];
			} catch (err) {
				if (!live) return;
				[failure, phase] = [errorText(err, afe.t), 'failed'];
			}
		})();
		return () => (live = false);
	});
	const game = $derived(path === null ? '' : basename(gameOf(path) ?? '') || folder || afe.t('godot.assets.thisGame'));
</script>

{#if path === null}
	<BaseAlert tone="warning">{afe.t('godot.assets.asset.invalid')}</BaseAlert>
{:else if asset}
	<div class="one"><AssetCard {afe} {root} {folder} {game} {asset} /></div>
{:else if phase === 'failed'}
	<BaseAlert tone="danger">{failure}</BaseAlert>
{:else if phase === 'missing'}
	<BaseAlert tone="warning">{afe.t('godot.assets.asset.missing', { path })}</BaseAlert>
{:else}
	<BaseSpinner />
{/if}

<style>
	.one {
		max-width: 24rem;
	}
</style>
