// `$afe` for component tests: AFE's own small components rendered for real from the AFE checkout (`AFE_DIR`), and stand-ins
// for what jsdom cannot do (the actions popover, the dropdown, the image/audio/3D viewer).
// Importing AFE's whole `afe.ts` would load its browser-only dependencies, which jsdom cannot.
export { default as BaseAlert } from '@afe-lib/components/base/feedback/BaseAlert.svelte';
export { default as BaseBadge } from '@afe-lib/components/base/feedback/BaseBadge.svelte';
export { default as BaseButton } from '@afe-lib/components/base/form/BaseButton.svelte';
export { default as BaseCheckbox } from '@afe-lib/components/base/form/BaseCheckbox.svelte';
export { default as BaseIcon } from '@afe-lib/components/base/display/BaseIcon.svelte';
export { default as BasePopover } from '@afe-lib/components/base/overlay/BasePopover.svelte';
export { default as BaseSpinner } from '@afe-lib/components/base/feedback/BaseSpinner.svelte';
export { default as BaseActionMenuButton } from './stubs/BaseActionMenuButton.svelte';
export { default as BaseSelect } from './stubs/BaseSelect.svelte';
export { default as MediaView } from './stubs/MediaView.svelte';
export type { AfeContext } from '@afe-lib/afe.ts';
