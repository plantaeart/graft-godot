<script lang="ts">
	// Draws nothing: AFE runs it while a chat is open, to keep the number of outdated assets on the Game assets tab.
	import type { AfeContext } from '$afe';
	import { findGames, loadAssets, staleAssets } from '../../core/assets.ts';

	let { afe }: { props?: Record<string, unknown>; afe: AfeContext } = $props();

	// Counted when the chat opens (also while a reply runs) and again when a reply ends: that is when the assistant has changed files.
	let ended = $state(0);
	$effect(() => {
		const reaction = afe.mascot().reaction;
		if (reaction && reaction.trigger !== 'working') ended = reaction.seq;
	});

	$effect(() => {
		void ended;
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
