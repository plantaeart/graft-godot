// How the assets of a game were made: `assets/source/art.lock`, written by the scripts of the afe-godot-art skill (node runs
// this file as it is) and read by the Game assets page. Both compare contents with the one `hashText`/`hashBytes` below.

/** Not a `.json` name: everything that lists `assets/source/` takes those for specs. */
export const RECORD_NAME = 'art.lock';

export const ART_KINDS = ['sprite', 'tileset', 'model', 'sfx', 'music'] as const;
export type ArtKind = (typeof ART_KINDS)[number];

/** One spec: the hash of its text and of each file it made (paths from the game's folder). */
export type Made = { kind: ArtKind; spec: string; outputs: Record<string, string> };
/** Spec file name in `assets/source/` -> how it was made. */
export type ArtRecord = Record<string, Made>;

/** 64 bits as hex, to see an edit (cyrb53's mix; not for security). Another algorithm makes every asset of every game look edited. */
export function hashBytes(bytes: Uint8Array): string {
	let a = 0xdeadbeef;
	let b = 0x41c6ce57;
	for (let i = 0; i < bytes.length; i++) {
		a = Math.imul(a ^ bytes[i], 2654435761);
		b = Math.imul(b ^ bytes[i], 1597334677);
	}
	a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
	b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
	return [b, a].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

/** A text file, whatever line endings git gave it on this machine. */
export const hashText = (text: string) => hashBytes(new TextEncoder().encode(text.replaceAll('\r\n', '\n')));

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Null when the text is not a record this version can read (cut short, a merge conflict, a later version). */
export function parseRecord(text: string): ArtRecord | null {
	let file: unknown;
	try {
		file = JSON.parse(text);
	} catch {
		return null;
	}
	if (!isObject(file) || file.version !== 1 || !isObject(file.specs)) return null;
	const sound = Object.values(file.specs).every(
		(m) =>
			isObject(m) &&
			ART_KINDS.includes(m.kind as ArtKind) &&
			typeof m.spec === 'string' &&
			isObject(m.outputs) &&
			Object.values(m.outputs).every((h) => typeof h === 'string')
	);
	return sound ? (file.specs as ArtRecord) : null;
}

const byKey = <V>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

export function formatRecord(record: ArtRecord): string {
	const specs = Object.entries(record).map(([name, m]) => [name, { kind: m.kind, spec: m.spec, outputs: byKey(m.outputs) }]);
	return `${JSON.stringify({ version: 1, specs: byKey(Object.fromEntries(specs)) }, null, 2)}\n`;
}
