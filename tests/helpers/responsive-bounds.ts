import type { Page } from '@playwright/test';

export interface TabstripOverflow {
  recognized: boolean;
  overflowX: string;
  direction: string;
  transform: string;
  viewportWidth: number;
  left: number;
  right: number;
  clientWidth: number;
  scrollWidth: number;
  padding: number;
  tabWidth: number;
  labelFits: boolean;
}

// Only this known component can have intentionally offscreen controls. A
// hidden/clipped region, oversized label or page overflow is still a failure.
export function intentionalTabstripOverflow(strip: TabstripOverflow | null): boolean {
  if (!strip || !strip.recognized || !strip.labelFits) return false;
  if (!['auto', 'scroll'].includes(strip.overflowX) || strip.direction !== 'row' || strip.transform !== 'none') return false;
  if (![strip.viewportWidth, strip.left, strip.right, strip.clientWidth, strip.scrollWidth, strip.padding, strip.tabWidth].every(Number.isFinite)) return false;
  return strip.viewportWidth > 0 && strip.clientWidth > 0 && strip.padding >= 0 && strip.tabWidth > 0
    && strip.left >= -1 && strip.right <= strip.viewportWidth + 1
    && strip.right > strip.left && strip.clientWidth <= strip.right - strip.left + 1
    && strip.scrollWidth > strip.clientWidth + 1 && strip.tabWidth <= strip.clientWidth - strip.padding + 1;
}

export async function clippedControls(page: Page): Promise<string[]> {
  const controls = await page.locator('a:visible, button:visible, input:visible, select:visible').evaluateAll(elements => elements
    .filter(element => {
      const box = element.getBoundingClientRect();
      return box.left < -1 || box.right > innerWidth + 1;
    }).map(element => {
      const parent = element.parentElement;
      const recognized = element.matches('.cinematic-showcase[data-enhanced="true"] .showcase-selection[role="tablist"][aria-orientation="horizontal"] > [data-showcase-select][role="tab"]');
      if (!recognized || !parent) return { text: element.textContent ?? '', strip: null };
      const bounds = parent.getBoundingClientRect();
      const style = getComputedStyle(parent);
      const label = element.querySelector('span:not(.choice-number)');
      const range = document.createRange();
      if (label) range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      const labelBox = label?.getBoundingClientRect();
      return { text: element.textContent ?? '', strip: {
        recognized, overflowX: style.overflowX, direction: style.flexDirection,
        transform: getComputedStyle(element).transform === 'none' ? style.transform : getComputedStyle(element).transform,
        viewportWidth: innerWidth, left: bounds.left, right: bounds.right,
        clientWidth: parent.clientWidth, scrollWidth: parent.scrollWidth,
        padding: parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
        tabWidth: element.getBoundingClientRect().width,
        labelFits: Boolean(labelBox && text.width > 0 && text.left >= labelBox.left - 1 && text.right <= labelBox.right + 1
          && text.top >= labelBox.top - 1 && text.bottom <= labelBox.bottom + 1),
      } };
    }));
  return controls.filter(control => !intentionalTabstripOverflow(control.strip)).map(control => control.text);
}
