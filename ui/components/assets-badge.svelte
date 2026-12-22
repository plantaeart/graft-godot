<script lang="ts">
	// Draws nothing: AFE runs it while a Dev chat is open, to keep the number of outdated assets on the Game assets tab.
	import type { AfeContext } from '$afe';
	import { findGames, loadAssets, staleAssets } from '../../core/assets.ts';

	let { afe }: { props?: Record<string, unknown>; afe: AfeContext } = $props();

	const reaction = $derived(afe.mascot().reaction);
	// Counted when the chat opens and again when a reply ends: that is when the assistant has changed files.
	const turn = $derived(reaction?.trigger === 'working' ? null : (reaction?.seq ?? 0));

	$effect(() => {
		if (turn === null) return;
		let live = true;
		(async () => {
			let count = 0;
			try {
				const list = (path: string) => afe.files.list('chat', path);
				const read = (path: string) => afe.files.read('chat', path);
				for (const game of (await findGames(list)).games) count += staleAssets(await loadAssets(list, game, read)).length;
			} catch {
				// A folder that cannot be read has no number; the opened tool says why.
				count = 0;
			}
			if (live) afe.badge(count ? { count, tone: 'warning' } : null);
		})();
		return () => (live = false);
	});
</script>
