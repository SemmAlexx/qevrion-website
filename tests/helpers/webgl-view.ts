import type { Locator, Page } from '@playwright/test';
import type { SceneState } from '../../src/lib/scene-state';

export type RenderedView = SceneState;

export async function observeRenderedView(page: Page): Promise<void> {
  await page.addInitScript(() => {
    document.addEventListener('qevrion:scene-state', event => {
      if (event.target instanceof HTMLCanvasElement && event instanceof CustomEvent) {
        const canvas = event.target as HTMLCanvasElement & { __renderedView?: unknown };
        canvas.__renderedView = event.detail;
      }
    });
  });
}

export async function renderedView(canvas: Locator): Promise<RenderedView | null> {
  const state: unknown = await canvas.evaluate(element => {
    element.dispatchEvent(new Event('qevrion:scene-state-request'));
    return (element as HTMLCanvasElement & { __renderedView?: unknown }).__renderedView ?? null;
  });
  return isRenderedView(state) ? state : null;
}

export function isRenderedView(value: unknown): value is RenderedView {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<RenderedView>;
  const vector = (values: unknown, length: number) => Array.isArray(values) && values.length === length && values.every(Number.isFinite);
  return state.version === 1 && Number.isInteger(state.frame) && state.frame! > 0
    && vector(state.matrix, 16) && vector(state.projectionMatrix, 16) && vector(state.cameraPosition, 3) && vector(state.cameraQuaternion, 4)
    && vector(state.sculptureMatrix, 16) && vector(state.coreMatrix, 16)
    && [state.drawCalls, state.triangles, state.points].every(value => Number.isInteger(value) && value! >= 0);
}

export function matrixDifference(actual: readonly number[] | undefined, expected: readonly number[]): number {
  if (!actual || actual.length !== 16 || expected.length !== 16) return NaN;
  if (![...actual, ...expected].every(Number.isFinite)) return NaN;
  return Math.max(...actual.map((value, index) => Math.abs(value - expected[index]!)));
}

export function viewDifference(actual: Pick<RenderedView, 'matrix'> | null, expected: Pick<RenderedView, 'matrix'>): number {
  return matrixDifference(actual?.matrix, expected.matrix);
}
