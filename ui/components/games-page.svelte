<script lang="ts">
	import type { AfeContext } from '$afe';
	import AssetsBrowser from './assets-browser.svelte';

	let { afe }: { props?: Record<string, unknown>; afe: AfeContext } = $props();
</script>

<AssetsBrowser {afe} source="granted" />
