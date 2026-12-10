import type { PerspectiveCamera } from 'three';

export interface HeroFraming {
  fullWidth: number;
  fullHeight: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

// Apply the CSS poster's virtual film frame, not the canvas aspect ratio.
// R3F can update the latter on resize; reapply only when a number changes.
export function applyHeroFraming(camera: PerspectiveCamera, frame: HeroFraming): boolean {
  const view = camera.view;
  if (camera.aspect === frame.fullWidth / frame.fullHeight && view?.enabled
    && view.fullWidth === frame.fullWidth && view.fullHeight === frame.fullHeight
    && view.offsetX === frame.offsetX && view.offsetY === frame.offsetY
    && view.width === frame.width && view.height === frame.height) return false;
  camera.setViewOffset(frame.fullWidth, frame.fullHeight, frame.offsetX, frame.offsetY, frame.width, frame.height);
  return true;
}
