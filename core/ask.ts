// Sends an asset message: AFE versions with `confirmSend` show it and the chat to send it to first; older ones send at once.
type Sender = {
	send: (text: string, options?: { note?: string }) => void;
	confirmSend?: (text: string, options?: { note?: string }) => Promise<{ sent: boolean }>;
};

/** True once sent, false when the user cancelled. */
export async function ask(afe: Sender, { text, note }: { text: string; note: string }): Promise<boolean> {
	if (afe.confirmSend) return (await afe.confirmSend(text, { note })).sent;
	afe.send(text, { note });
	return true;
}
