// A fake `afe` context: folders on disk through `filesOver`, English texts from the real locale file (a missing key fails a test), spies for send (`sent`) and confirmSend (`asked`; `noConfirm` makes an AFE that has none).
import { filesOver } from '../support/game.ts';
import en from '../../ui/locales/en.json';

/** The ICU subset the catalogue uses: `{name}` and `{count, plural, one {…} other {…}}` (with `#`). */
export function text(key: string, values: Record<string, unknown> = {}): string {
	const found = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
	if (typeof found !== 'string') return key;
	return found
		.replace(/\{(\w+), plural, one \{([^}]*)\} other \{([^}]*)\}\}/g, (_, name: string, one: string, other: string) =>
			(Number(values[name]) === 1 ? one : other).replace('#', String(values[name]))
		)
		.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

export function fakeAfe(options: { folders?: Record<string, string>; labels?: Record<string, string>; names?: Record<string, string>; paths?: Record<string, string>; chatId?: string; fail?: { status?: number }; request?: () => Promise<void>; noConfirm?: boolean; cancel?: boolean } = {}) {
	const sent: { text: string; note?: string }[] = [];
	const asked: { text: string; note?: string }[] = [];
	const badges: unknown[] = [];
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
		toast: () => {},
		t: text,
		locale: () => 'en',
		mascot: () => ({ reaction: null }),
		badge: (b: unknown) => void badges.push(b),
		files: { ...filesOver(options.folders ?? {}, options.labels, fail, options.names, options.paths), ...(options.request ? { request: options.request } : {}) }
	};
	return { afe: afe as never, sent, asked, badges, fail };
}
