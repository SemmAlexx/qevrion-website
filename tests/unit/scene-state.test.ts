import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { CORE_NAME, SCULPTURE_NAME, SCENE_STATE_REQUEST, SCENE_STATE_RESPONSE, installSceneStateProbe, type SceneState } from '../../src/lib/scene-state';
import { isRenderedView, matrixDifference, viewDifference } from '../helpers/webgl-view';

function fixture() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(43, 1, 0.1, 1000);
  camera.position.set(0, 0.8, 8);
  camera.lookAt(0, 0, 0);
  const sculpture = new Group();
  sculpture.name = SCULPTURE_NAME;
  sculpture.rotation.set(0.12, 0, -0.18);
  const core = new Group();
  core.name = CORE_NAME;
  core.rotation.set(0.3, 0.5, 0.3);
  sculpture.add(core);
  scene.add(sculpture);
  const canvas = new EventTarget() as HTMLCanvasElement;
  // Protocol fixture only; this deliberately has no WebGL uniform API. GPU
  // rendering is verified separately by Playwright, never by this unit suite.
  const renderer = { domElement: canvas, info: { render: { calls: 9, triangles: 100, points: 70 } } } as Pick<WebGLRenderer, 'domElement' | 'info'>;
  const invalidate = vi.fn();
  const previous = vi.fn();
  scene.onAfterRender = previous;
  const snapshots: SceneState[] = [];
  canvas.addEventListener(SCENE_STATE_RESPONSE, event => snapshots.push((event as CustomEvent<SceneState>).detail));
  const dispose = installSceneStateProbe(renderer, scene, camera, invalidate);
  const completeFrame = (renderedCamera = camera) => {
    scene.updateMatrixWorld(true);
    renderedCamera.updateMatrixWorld(true);
    Reflect.apply(scene.onAfterRender, scene, [renderer, scene, renderedCamera]);
  };
  return { scene, camera, sculpture, core, canvas, snapshots, invalidate, previous, dispose, completeFrame };
}

describe('completed-scene state protocol (no GPU simulation)', () => {
  it('emits nothing until the correct canvas requests a frame, including demand mode', () => {
    const f = fixture();
    f.completeFrame();
    new EventTarget().dispatchEvent(new Event(SCENE_STATE_REQUEST));
    expect(f.snapshots).toEqual([]);
    expect(f.invalidate).not.toHaveBeenCalled();
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    expect(f.invalidate).toHaveBeenCalledTimes(1);
    expect(f.snapshots).toEqual([]);
    f.completeFrame();
    expect(f.snapshots).toHaveLength(1);
    expect(isRenderedView(f.snapshots[0])).toBe(true);
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    expect(f.invalidate).toHaveBeenCalledTimes(1);
    f.dispose();
  });

  it('returns immutable numeric copies of actual camera/object matrices without live references', () => {
    const f = fixture();
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    f.completeFrame();
    const snapshot = f.snapshots[0]!;
    expect(snapshot.matrix).toEqual(f.camera.matrixWorldInverse.elements);
    expect(snapshot.projectionMatrix).toEqual(f.camera.projectionMatrix.elements);
    expect(snapshot.cameraPosition).toEqual(f.camera.position.toArray());
    expect(snapshot.cameraQuaternion).toEqual(f.camera.quaternion.toArray());
    expect(snapshot.sculptureMatrix).toEqual(f.sculpture.matrixWorld.elements);
    expect(snapshot.coreMatrix).toEqual(f.core.matrixWorld.elements);
    expect(Object.keys(snapshot).sort()).toEqual(['version', 'frame', 'matrix', 'projectionMatrix', 'cameraPosition', 'cameraQuaternion', 'sculptureMatrix', 'coreMatrix', 'drawCalls', 'triangles', 'points'].sort());
    expect(Object.isFrozen(snapshot)).toBe(true);
    for (const vector of [snapshot.matrix, snapshot.projectionMatrix, snapshot.cameraPosition, snapshot.cameraQuaternion, snapshot.sculptureMatrix, snapshot.coreMatrix]) expect(Object.isFrozen(vector)).toBe(true);
    f.camera.position.x = 3;
    f.core.rotation.y = 1;
    f.completeFrame();
    expect(snapshot.cameraPosition[0]).toBe(0);
    expect(matrixDifference(f.snapshots[1]!.coreMatrix, snapshot.coreMatrix)).toBeGreaterThan(0.01);
    f.dispose();
  });

  it('tracks camera movement/reset independently of optional GPU uniforms and preserves object pose', () => {
    const f = fixture();
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    f.completeFrame();
    const initial = f.snapshots[0]!;
    f.camera.position.set(4, 0.8, Math.sqrt(48));
    f.camera.lookAt(0, 0, 0);
    f.completeFrame();
    const moved = f.snapshots[1]!;
    expect(viewDifference(moved, initial)).toBeGreaterThan(0.01);
    f.camera.position.set(0, 0.8, 8);
    f.camera.lookAt(0, 0, 0);
    f.completeFrame();
    const reset = f.snapshots[2]!;
    expect(viewDifference(reset, initial)).toBeLessThan(1e-5);
    expect(reset.frame).toBeGreaterThan(moved.frame);
    expect(matrixDifference(reset.sculptureMatrix, initial.sculptureMatrix)).toBeLessThan(1e-6);
    expect(matrixDifference(reset.coreMatrix, initial.coreMatrix)).toBeLessThan(1e-6);
    f.dispose();
  });

  it('ignores other cameras and refuses incomplete scenes', () => {
    const f = fixture();
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    f.completeFrame(new PerspectiveCamera());
    expect(f.snapshots).toEqual([]);
    f.sculpture.remove(f.core);
    f.completeFrame();
    expect(f.snapshots).toEqual([]);
    f.dispose();
  });

  it('composes and restores render callbacks and removes its request listener', () => {
    const f = fixture();
    f.completeFrame();
    expect(f.previous).toHaveBeenCalledTimes(1);
    f.dispose();
    expect(f.scene.onAfterRender).toBe(f.previous);
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    expect(f.invalidate).not.toHaveBeenCalled();
  });

  it.each([null, {}, { version: 1, frame: 0 }, { version: 2, frame: 1 }])('rejects absent/incomplete/unknown protocol data %#', data => {
    expect(isRenderedView(data)).toBe(false);
  });

  it('rejects nonfinite transforms and invalid render counters', () => {
    const f = fixture();
    f.canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST));
    f.completeFrame();
    const state = f.snapshots[0]!;
    expect(isRenderedView({ ...state, matrix: Array(16).fill(NaN) })).toBe(false);
    expect(isRenderedView({ ...state, projectionMatrix: undefined })).toBe(false);
    expect(isRenderedView({ ...state, projectionMatrix: Array(16).fill(NaN) })).toBe(false);
    expect(isRenderedView({ ...state, coreMatrix: Array(16).fill(Infinity) })).toBe(false);
    expect(isRenderedView({ ...state, frame: -1 })).toBe(false);
    expect(isRenderedView({ ...state, drawCalls: -1 })).toBe(false);
    f.dispose();
  });
});
