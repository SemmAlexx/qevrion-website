export const STORY_PROGRESS = 'qevrion:story-progress';
export const STORY_MOTION = 'qevrion:story-motion';
export const clampProgress = (value: number): number => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

// Natural document scrolling; mobile gets a shorter visual passage rather
// than a desktop-length pinned sequence. No wheel/touch events are cancelled.
export function storyProgress(top: number, height: number, viewport: number, mobile: boolean): number {
  if (![top, height, viewport].every(Number.isFinite) || viewport <= 0 || height <= 0) return 0;
  return clampProgress((viewport * (mobile ? 0.45 : 0.15) - top) / Math.max(height - viewport * (mobile ? 0.35 : 0.7), 1));
}
