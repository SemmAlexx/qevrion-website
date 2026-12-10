import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { applyHeroFraming, type HeroFraming } from '../../src/lib/hero-framing';

function fixture(width: number, height: number) {
  const diameter = width > 900 ? Math.min(width * 0.88, 1260) : 780;
  const left = width > 900 ? width * 0.93 - diameter : width * (width < 360 ? 0.2 : 0.28);
  const top = height * (width > 900 ? -0.23 : 0.08);
  const frame: HeroFraming = { fullWidth: diameter, fullHeight: diameter,
    offsetX: -left, offsetY: -top, width, height };
  const camera = new PerspectiveCamera(43, width / height, 0.1, 1000);
  camera.position.set(0, 0.8, 8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const project = (point: Vector3) => {
    const ndc = point.clone().project(camera);
    return { x: (ndc.x + 1) * width / 2, y: (1 - ndc.y) * height / 2 };
  };
  return { camera, frame, left, top, diameter, project };
}

describe('poster/camera framing geometry (real Three.js math, no GPU)', () => {
  it.each([[320, 740], [375, 812], [390, 844], [430, 932], [1440, 780]])(
    'projects the planet to the CSS film-frame centre without stretching at %i×%i', (width, height) => {
      const f = fixture(width!, height!);
      applyHeroFraming(f.camera, f.frame);
      const centre = f.project(new Vector3());
      expect(centre.x).toBeCloseTo(f.left + f.diameter / 2, 6);
      expect(centre.y).toBeCloseTo(f.top + f.diameter / 2, 6);
      const right = f.project(new Vector3(1, 0, 0).applyQuaternion(f.camera.quaternion));
      const up = f.project(new Vector3(0, 1, 0).applyQuaternion(f.camera.quaternion));
      expect(right.x - centre.x).toBeCloseTo(centre.y - up.y, 6);
      // A 2.7-unit sphere at the actual camera distance fills ~90% of the
      // square poster frame. Assert geometry, not a particular GPU's pixels.
      const angularRadius = Math.asin(2.7 / f.camera.position.length());
      const projectedDiameter = Math.tan(angularRadius) / Math.tan(43 * Math.PI / 360);
      expect(projectedDiameter).toBeGreaterThan(0.88);
      expect(projectedDiameter).toBeLessThan(0.94);
    },
  );

  it('repairs an overwritten aspect ratio and updates the crop on resize', () => {
    const f = fixture(1440, 780);
    applyHeroFraming(f.camera, f.frame);
    const expected = f.camera.projectionMatrix.clone();
    f.camera.aspect = 1440 / 780;
    f.camera.updateProjectionMatrix();
    expect(f.camera.projectionMatrix.equals(expected)).toBe(false);
    expect(applyHeroFraming(f.camera, f.frame)).toBe(true);
    expect(f.camera.projectionMatrix.equals(expected)).toBe(true);
    const mobile = fixture(390, 844);
    expect(applyHeroFraming(f.camera, mobile.frame)).toBe(true);
    expect(f.camera.view?.offsetX).toBe(-mobile.left);
    expect(f.camera.view?.width).toBe(390);
    expect(applyHeroFraming(f.camera, mobile.frame)).toBe(false);
  });
});
