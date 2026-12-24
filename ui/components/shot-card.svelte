<script lang="ts">
	// One picture the assistant took of the game: it opens large, says when it was taken, and can be sent back to the assistant.
	import { BaseActionMenuButton, MediaView, type AfeContext } from '$afe';
	import { ask } from '../../core/ask.ts';
	import type { Found } from '../../core/assets.ts';
	import { shotMessage } from '../../core/prompts.ts';

	let { afe, root, folder, game, shot }: { afe: AfeContext; root: string; folder: string; game: string; shot: Found } = $props();

	const taken = $derived(new Date(shot.mtime));
	const date = $derived(new Intl.DateTimeFormat(afe.locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(taken));
</script>

<article class="card" aria-label={shot.name}>
	<MediaView file={{ path: shot.path, name: shot.name, kind: 'image', size: shot.size }} src={afe.files.url(root, shot.path)} compact />
	<div class="foot">
		<time datetime={taken.toISOString()}>{date}</time>
		<BaseActionMenuButton
			variant="ghost"
			label={afe.t('godot.assets.shots.ask', { name: shot.name })}
			menuLabel={afe.t('godot.assets.shots.menu')}
			items={[{ value: 'fix', name: afe.t('godot.assets.shots.fix') }]}
			onselect={() => void ask(afe, shotMessage(afe.t, shot, game, folder))}
			size="sm"
		/>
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
	/* The card is the one box: AFE's preview drops its own. */
	.card :global(figure) {
		background: none;
		border: 0;
		box-shadow: none;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--afe-space-2);
		padding: 0 var(--afe-space-1) var(--afe-space-1) var(--afe-space-3);
		color: var(--afe-muted);
		font-size: var(--afe-text-sm);
	}
</style>
