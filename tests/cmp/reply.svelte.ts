// The state of the replies as `afe.mascot()` tells it, reactive like AFE's.
export const reply = $state<{ reaction: { trigger: 'working' | 'done'; seq: number } | null }>({ reaction: null });
