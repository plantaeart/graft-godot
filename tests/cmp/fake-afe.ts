// A fake `afe` context: folders on disk through `filesOver`, English texts from the real locale file (a missing key fails a test), spies for send.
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

export function fakeAfe(options: { folders?: Record<string, string>; labels?: Record<string, string>; chatId?: string; fail?: { status?: number }; request?: () => Promise<void> } = {}) {
	const sent: { text: string; note?: string }[] = [];
	const fail = options.fail ?? {};
	const afe = {
		send: (message: string, opts?: { note?: string }) => void sent.push({ text: message, note: opts?.note }),
		fileUrl: (p: string) => p,
		outputs: async () => [],
		chatId: () => options.chatId,
		toast: () => {},
		t: text,
		locale: () => 'en',
		files: { ...filesOver(options.folders ?? {}, options.labels, fail), ...(options.request ? { request: options.request } : {}) }
	};
	return { afe: afe as never, sent, fail };
}
