// The pictures the assistant took of a game: the images below its `test-results/`, by subfolder. They are not assets of the game.
import { join, kindOf, statusOf, type Entry, type Found, type List } from './assets.ts';

export const SHOTS_DIR = 'test-results';
/** `depth`: levels of folders below `test-results/`; `folders`: how many are listed at most; `pictures`: how many are shown at most. */
export const SHOT_LIMITS = { depth: 3, folders: 40, pictures: 200 };

export type Shots = {
	/** Newest first, and so are the pictures of each; `dir` is relative to `test-results/`, `''` for itself. */
	folders: { dir: string; shots: Found[] }[];
	count: number;
	/** Older pictures or folders were left out. */
	truncated: boolean;
	/** The folders AFE would not list (too many files, not readable). */
	unlisted: string[];
};

const newestFirst = (a: Pick<Entry, 'name' | 'mtime'>, b: Pick<Entry, 'name' | 'mtime'>) => b.mtime - a.mtime || (a.name < b.name ? -1 : 1);

/** Never rejects: a game without pictures has none, and a folder that cannot be listed is named in `unlisted`. */
export async function loadShots(list: List, game: string, limits = SHOT_LIMITS): Promise<Shots> {
	const base = join(game, SHOTS_DIR);
	const found: (Found & { dir: string })[] = [];
	const unlisted: string[] = [];
	let truncated = false;
	let listed = 0;
	let level = [''];
	for (let depth = 0; level.length; depth++) {
		listed += level.length;
		const below: (Entry & { dir: string })[] = [];
		await Promise.all(
			level.map(async (dir) => {
				let entries: Entry[];
				try {
					entries = await list(join(base, dir));
				} catch (err) {
					if (statusOf(err) !== '404') unlisted.push(join(SHOTS_DIR, dir));
					return;
				}
				for (const e of entries) {
					if (e.name.startsWith('.')) continue;
					if (e.kind === 'folder') below.push({ ...e, dir: join(dir, e.name) });
					else if (kindOf(e.name) === 'image') found.push({ path: join(base, dir, e.name), name: e.name, size: e.size, mtime: e.mtime, dir });
				}
			})
		);
		const room = depth < limits.depth ? limits.folders - listed : 0;
		truncated ||= below.length > room;
		level = below.sort(newestFirst).slice(0, room).map((e) => e.dir);
	}
	truncated ||= found.length > limits.pictures;
	const kept = found.sort(newestFirst).slice(0, limits.pictures);
	const folders = new Map<string, Found[]>();
	for (const { dir, ...shot } of kept) folders.set(dir, [...(folders.get(dir) ?? []), shot]);
	return { folders: [...folders].map(([dir, shots]) => ({ dir, shots })), count: kept.length, truncated, unlisted: unlisted.sort() };
}
