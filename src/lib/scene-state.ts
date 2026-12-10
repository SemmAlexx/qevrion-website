import type { Camera, Scene, WebGLRenderer } from 'three';

export const SCENE_STATE_REQUEST = 'qevrion:scene-state-request';
export const SCENE_STATE_RESPONSE = 'qevrion:scene-state';
export const SCULPTURE_NAME = 'orbital-sculpture';
export const CORE_NAME = 'orbital-core';

export interface SceneState {
  readonly version: 1;
  readonly frame: number;
  readonly matrix: readonly number[];
  readonly projectionMatrix: readonly number[];
  readonly cameraPosition: readonly number[];
  readonly cameraQuaternion: readonly number[];
  readonly sculptureMatrix: readonly number[];
  readonly coreMatrix: readonly number[];
  readonly drawCalls: number;
  readonly triangles: number;
  readonly points: number;
}

// Copy only public geometry state, never live Three.js objects or mutators.
// No snapshot allocations occur until an observer explicitly requests one.
export function installSceneStateProbe(
  renderer: Pick<WebGLRenderer, 'domElement' | 'info'>,
  scene: Scene,
  camera: Camera,
  invalidate: () => void,
): () => void {
  const canvas = renderer.domElement;
  const previous = scene.onAfterRender;
  let requested = false;
  let frame = 0;
  const request = () => {
    if (requested) return;
    requested = true;
    invalidate(); // Wake an already-paused/demand scene for the initial sample.
  };
  const afterRender: typeof previous = function (this: Scene, ...args) {
    Reflect.apply(previous, this, args);
    if (args[2] !== camera) return;
    frame++;
    if (!requested) return;
    const sculpture = scene.getObjectByName(SCULPTURE_NAME);
    const core = scene.getObjectByName(CORE_NAME);
    if (!sculpture || !core) return;
    const snapshot: SceneState = Object.freeze({
      version: 1,
      frame,
      matrix: Object.freeze(camera.matrixWorldInverse.toArray()),
      projectionMatrix: Object.freeze(camera.projectionMatrix.toArray()),
      cameraPosition: Object.freeze(camera.position.toArray()),
      cameraQuaternion: Object.freeze(camera.quaternion.toArray()),
      sculptureMatrix: Object.freeze(sculpture.matrixWorld.toArray()),
      coreMatrix: Object.freeze(core.matrixWorld.toArray()),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      points: renderer.info.render.points,
    });
    canvas.dispatchEvent(new CustomEvent(SCENE_STATE_RESPONSE, { detail: snapshot, bubbles: true }));
  };
  scene.onAfterRender = afterRender;
  canvas.addEventListener(SCENE_STATE_REQUEST, request);
  return () => {
    canvas.removeEventListener(SCENE_STATE_REQUEST, request);
    if (scene.onAfterRender === afterRender) scene.onAfterRender = previous;
  };
}
