import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { viewDifference, type RenderedView } from '../helpers/webgl-view';

function cameraView(angle: number): Pick<RenderedView, 'matrix'> {
  const camera = new PerspectiveCamera(43, 1, 0.1, 1000);
  camera.position.set(Math.sin(angle) * 8, 0.8, Math.cos(angle) * 8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return { matrix: Array.from(new Float32Array(camera.matrixWorldInverse.elements)) };
}

describe('rendered camera comparison', () => {
  it('distinguishes a rotated camera and accepts the restored view within Float32 precision', () => {
    const initial = cameraView(0);
    expect(viewDifference(cameraView(Math.PI / 6), initial)).toBeGreaterThan(0.01);
    expect(viewDifference(cameraView(2 * Math.PI), initial)).toBeLessThan(0.00001);
  });

  it.each([null, { matrix: [], uploads: 1 }, { matrix: Array(16).fill(NaN), uploads: 1 }, { matrix: Array(16).fill(Infinity), uploads: 1 }])('rejects missing or invalid view data %#', actual => {
    const difference = viewDifference(actual, cameraView(0));
    expect(difference > 0.01).toBe(false);
    expect(difference < 0.00001).toBe(false);
  });
});
