// The messages the asset actions send to the assistant: a clean sentence (`text`) and the paths for the assistant only (`note`).
import type { Asset } from './assets.ts';

export type T = (key: string, values?: Record<string, unknown>) => string;
export type Action = 'regenerate' | 'tweak' | 'use';

/** A sound effect is regenerated with a new seed (its spec is a preset and a seed); the rest from its spec. */
export const regenerateKey = (asset: Asset) => (asset.group === 'sfx' ? 'reseed' : 'regenerate');

export function actionMessage(t: T, action: Action, asset: Asset, game: string, folder: string): { text: string; note: string } {
	const key = action === 'regenerate' ? regenerateKey(asset) : action;
	const lines = [t('godot.assets.note.asset', { path: asset.path })];
	if (folder) lines.push(t('godot.assets.note.folder', { folder }));
	if (asset.source) lines.push(t('godot.assets.note.spec', { path: asset.source.path }));
	return { text: t(`godot.assets.prompt.${key}`, { name: asset.name, game }), note: lines.join('\n') };
}
