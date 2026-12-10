import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from '@playwright/test';
import { Group, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { CORE_NAME, SCULPTURE_NAME, SCENE_STATE_REQUEST, SCENE_STATE_RESPONSE, installSceneStateProbe } from '../../src/lib/scene-state';
import { nextPrototypeView } from '../helpers/prototype-view';
import { renderedView, viewDifference } from '../helpers/webgl-view';

function fixture() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(43, 1, 0.1, 1000);
  camera.position.set(0, 0.8, 8); camera.lookAt(0, 0, 0);
  const sculpture = new Group(); sculpture.name = SCULPTURE_NAME;
  const core = new Group(); core.name = CORE_NAME;
  sculpture.add(core); scene.add(sculpture);
  const canvas = Object.assign(new EventTarget(), { dataset: { motion: 'running' }, __renderedView: undefined as unknown });
  const locator = { evaluate: (fn: (element: unknown, mode: unknown) => unknown, mode: unknown) => fn(canvas, mode) } as unknown as Locator;
  const renderer = { domElement: canvas, info: { render: { calls: 9, triangles: 100, points: 70 } } } as unknown as Pick<WebGLRenderer, 'domElement' | 'info'>;
  const invalidate = vi.fn();
  const remove = vi.spyOn(canvas, 'removeEventListener');
  const dispose = installSceneStateProbe(renderer, scene, camera, invalidate);
  canvas.addEventListener(SCENE_STATE_RESPONSE, event => { canvas.__renderedView = (event as CustomEvent).detail; });
  const draw = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); Reflect.apply(scene.onAfterRender, scene, [renderer, scene, camera]); };
  canvas.dispatchEvent(new Event(SCENE_STATE_REQUEST)); draw();
  return { canvas, locator, camera, draw, dispose, remove };
}

afterEach(() => vi.useRealTimers());
describe('prototype completed-render synchronization (protocol units, not browser/GPU tests)', () => {
  it('reproduces the old stale-cache race and waits for a fresh actual camera matrix', async () => {
    const f = fixture();
    const initial = (await renderedView(f.locator))!;
    f.camera.position.z = 10; f.camera.lookAt(0, 0, 0);
    expect(viewDifference(await renderedView(f.locator), initial)).toBe(0);
    let completed = false;
    const next = nextPrototypeView(f.locator).then(state => { completed = true; return state; });
    await Promise.resolve(); expect(completed).toBe(false);
    f.draw();
    const actual = await next;
    expect(actual.cameraPosition[2]).toBe(10);
    expect(actual.frame).toBeGreaterThan(initial.frame);
    expect(viewDifference(actual, initial)).toBeGreaterThan(1);
    f.dispose();
  });

  it('does not acknowledge Pause until a completed frame uses paused props', async () => {
    const f = fixture(); let completed = false;
    const next = nextPrototypeView(f.locator, 'paused').then(state => { completed = true; return state; });
    f.draw(); await Promise.resolve(); expect(completed).toBe(false);
    f.canvas.dataset.motion = 'paused'; f.draw();
    expect((await next).frame).toBe(3);
    expect(f.remove).toHaveBeenCalledWith(SCENE_STATE_RESPONSE, expect.any(Function));
    f.dispose();
  });

  it('fails on an unresponsive renderer and cleans up its listener', async () => {
    vi.useFakeTimers(); const f = fixture();
    const next = nextPrototypeView(f.locator, 'paused');
    const rejected = expect(next).rejects.toThrow('No completed prototype render in paused mode within 10s');
    await vi.advanceTimersByTimeAsync(10000); await rejected;
    expect(f.remove).toHaveBeenCalledWith(SCENE_STATE_RESPONSE, expect.any(Function));
    f.dispose();
  });

  it('rejects an invalid response instead of returning a successful empty observation', async () => {
    const f = fixture(); const next = nextPrototypeView(f.locator);
    f.canvas.dispatchEvent(new CustomEvent(SCENE_STATE_RESPONSE, { detail: { version: 1, frame: 0 } }));
    await expect(next).rejects.toThrow('invalid scene state');
    f.dispose();
  });
});
