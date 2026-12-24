// Which parts of the grid the user folded or hid: kept by AFE for each user (`afe.data`), one row per game.
import { hashText } from '../.agents/skills/afe-godot-art/scripts/record.ts';
import { join, type Read } from './assets.ts';

export const VIEW_COLLECTION = 'assets-view';
/** The part of the pictures; one of its folders is `screenshots/<folder>`. */
export const SHOTS_PART = 'screenshots';

/** Ids of parts. One the game no longer has stays: the part may come back. */
export type View = { folded: string[]; hidden: string[] };

const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

/** What was kept, whatever it holds: a value of another shape has no choices. */
export function parseView(value: unknown): View {
	const v = (value ?? {}) as Partial<Record<keyof View, unknown>>;
	return { folded: texts(v.folded), hidden: texts(v.hidden) };
}

/**
 * The key of a game's row: from the name in its `project.godot`, so the page and any Dev chat on the game share it (a chat does
 * not tell where its folder is); from `place` when there is none. Two copies of a game share their choices.
 */
export async function viewKey(read: Read, game: string, place: string): Promise<string> {
	const project = await read(join(game, 'project.godot')).catch(() => '');
	return hashText(/^config\/name="(.+)"\s*$/m.exec(project)?.[1] ?? place);
}
