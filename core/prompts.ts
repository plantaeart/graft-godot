// The messages the asset actions send to the assistant: a clean sentence (`text`) and the paths for the assistant only (`note`).
import type { Asset, Found } from './assets.ts';

export type T = (key: string, values?: Record<string, unknown>) => string;
export type Action = 'regenerate' | 'outdated' | 'tweak' | 'use';

/** A sound effect is regenerated with a new seed (its spec is a preset and a seed); the rest from its spec. An outdated one is always made from its edited spec (`outdated`). */
export const regenerateKey = (asset: Asset) => (asset.group === 'sfx' ? 'reseed' : 'regenerate');

/** AFE refuses a longer note (`afe.send`, `afe.confirmSend`). */
const NOTE_MAX = 2000;

/** One message for several assets of a game: every name in `text`, their paths in `note` as far as they fit. */
export function manyMessage(t: T, action: Action, assets: Asset[], game: string, folder: string): { text: string; note: string } {
	if (assets.length === 1) return actionMessage(t, action, assets[0], game, folder);
	const text = t(`godot.assets.many.${action}`, { count: assets.length, names: assets.map((a) => a.name).join(', '), game });
	let note = folder ? t('godot.assets.note.folder', { folder }) : '';
	for (const [i, asset] of assets.entries()) {
		const line = `${note && '\n'}${asset.path}${asset.source ? ` <- ${asset.source.path}` : ''}`;
		const rest = `\n${t('godot.assets.note.more', { count: assets.length - i })}`;
		if (note.length + line.length + rest.length > NOTE_MAX) return { text, note: note + rest };
		note += line;
	}
	return { text, note };
}

export function actionMessage(t: T, action: Action, asset: Asset, game: string, folder: string): { text: string; note: string } {
	const key = action === 'regenerate' ? regenerateKey(asset) : action;
	const lines = [t('godot.assets.note.asset', { path: asset.path })];
	if (folder) lines.push(t('godot.assets.note.folder', { folder }));
	if (asset.source) lines.push(t('godot.assets.note.spec', { path: asset.source.path }));
	return { text: t(`godot.assets.prompt.${key}`, { name: asset.name, game }), note: lines.join('\n') };
}

/** A picture of the game goes back to the assistant: look at it and fix what is wrong. */
export function shotMessage(t: T, shot: Found, game: string, folder: string): { text: string; note: string } {
	const lines = [t('godot.assets.note.picture', { path: shot.path })];
	if (folder) lines.push(t('godot.assets.note.folder', { folder }));
	return { text: t('godot.assets.prompt.fixShot', { name: shot.name, game }), note: lines.join('\n') };
}
