import type { Locator } from '@playwright/test';
import { isRenderedView, type RenderedView } from './webgl-view';

// Subscribe before requesting. A cached frame may predate Pause or the last
// scrub update. Only a subsequent completed render can acknowledge the mode.
export async function nextPrototypeView(canvas: Locator, motion?: 'paused' | 'running'): Promise<RenderedView> {
  const state: unknown = await canvas.evaluate((element, expectedMotion) => new Promise<unknown>((resolve, reject) => {
    const response = 'qevrion:scene-state';
    const dispose = () => { clearTimeout(timeout); element.removeEventListener(response, observe); };
    const observe = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.target !== element) return;
      if (expectedMotion && (element as HTMLElement).dataset.motion !== expectedMotion) return;
      dispose(); resolve(event.detail);
    };
    const timeout = setTimeout(() => { dispose(); reject(new Error(`No completed prototype render in ${expectedMotion ?? 'any'} mode within 10s`)); }, 10000);
    element.addEventListener(response, observe);
    element.dispatchEvent(new Event('qevrion:scene-state-request'));
  }), motion);
  if (!isRenderedView(state)) throw new Error('Completed prototype render returned invalid scene state');
  return state;
}
