// A fake `afe` context: folders on disk through `filesOver`, texts from the real locale files (a missing key fails a test), rows kept in memory (`rows`: pass the same map to be back on the page; `noSave` refuses to write), spies for send (`sent`) and confirmSend (`asked`; `noConfirm` makes an AFE that has none).
import { filesOver } from '../support/game.ts';
import en from '../../ui/locales/en.json';
import fr from '../../ui/locales/fr.json';

/** The ICU subset the catalogue uses: `{name}` and `{count, plural, one {…} other {…}}` (with `#`). */
export function text(key: string, values: Record<string, unknown> = {}, catalogue: object = en): string {
	const found = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], catalogue);
	if (typeof found !== 'string') return key;
	return found
		.replace(/\{(\w+), plural, one \{([^}]*)\} other \{([^}]*)\}\}/g, (_, name: string, one: string, other: string) =>
			(Number(values[name]) === 1 ? one : other).replace('#', String(values[name]))
		)
		.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

export function fakeAfe(options: { folders?: Record<string, string>; labels?: Record<string, string>; names?: Record<string, string>; paths?: Record<string, string>; chatId?: string; fail?: { status?: number }; request?: () => Promise<void>; noConfirm?: boolean; cancel?: boolean; rows?: Map<string, unknown>; noSave?: boolean; locale?: 'en' | 'fr'; reaction?: () => { trigger: string; seq: number } | null } = {}) {
	const sent: { text: string; note?: string }[] = [];
	const asked: { text: string; note?: string }[] = [];
	const badges: unknown[] = [];
	const toasts: string[] = [];
	const rows = options.rows ?? new Map<string, unknown>();
	const fail = options.fail ?? {};
	const afe = {
		send: (message: string, opts?: { note?: string }) => void sent.push({ text: message, note: opts?.note }),
		...(options.noConfirm
			? {}
			: {
					confirmSend: async (message: string, opts?: { note?: string }) => {
						asked.push({ text: message, note: opts?.note });
						return options.cancel ? { sent: false } : { sent: true, chatId: 'c1' };
					}
				}),
		fileUrl: (p: string) => p,
		outputs: async () => [],
		chatId: () => options.chatId,
		toast: (message: string) => void toasts.push(message),
		t: (key: string, values?: Record<string, unknown>) => text(key, values, options.locale === 'fr' ? fr : en),
		locale: () => options.locale ?? 'en',
		data: {
			get: async (collection: string, key: string) => (rows.has(`${collection}/${key}`) ? { key, value: rows.get(`${collection}/${key}`), updatedAt: 0 } : null),
			put: async (collection: string, key: string, value: unknown) => {
				if (options.noSave) throw new Error('refused');
				rows.set(`${collection}/${key}`, value);
			}
		},
		mascot: () => ({ reaction: options.reaction?.() ?? null }),
		badge: (b: unknown) => void badges.push(b),
		files: { ...filesOver(options.folders ?? {}, options.labels, fail, options.names, options.paths), ...(options.request ? { request: options.request } : {}) }
	};
	return { afe: afe as never, sent, asked, badges, toasts, rows, fail };
}
