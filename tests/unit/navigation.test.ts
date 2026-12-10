import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Execute the actual inline header controller. This fixture tests its focus,
// timer and inert contracts; browser geometry is covered by prototype/ux.spec.ts.
const script = readFileSync(new URL('../../src/components/Header.astro', import.meta.url), 'utf8')
  .match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
if (!script) throw new Error('Header controller missing');

function navigation(time = '.26s', reduced = false) {
  vi.useFakeTimers();
  type Handler = (event: { key?: string; preventDefault(): void }) => void;
  class ElementFixture {
    hidden = false;
    inert = false;
    dataset: Record<string, string> = {};
    attributes = new Map<string, string>();
    handlers = new Map<string, Handler>();
    focus = vi.fn((_options?: FocusOptions) => { document.activeElement = this; });
    setAttribute(name: string, value: string) { this.attributes.set(name, value); }
    getAttribute(name: string) { return this.attributes.get(name) ?? null; }
    removeAttribute(name: string) { this.attributes.delete(name); }
    addEventListener(name: string, handler: Handler) { this.handlers.set(name, handler); }
    getBoundingClientRect() { return {}; }
    querySelector() { return firstLink; }
    querySelectorAll() { return []; }
  }
  const toggle = new ElementFixture();
  const nav = new ElementFixture();
  const header = new ElementFixture();
  const panel = new ElementFixture();
  const firstLink = new ElementFixture();
  const main = new ElementFixture();
  const alreadyInert = new ElementFixture(); alreadyInert.inert = true;
  const elements = new Map([['.menu-toggle', toggle], ['#primary-navigation', nav], ['.site-header', header], ['.navigation-shell', panel]]);
  const document = {
    activeElement: null as ElementFixture | null,
    documentElement: new ElementFixture(),
    handlers: new Map<string, Handler>(),
    querySelector: (selector: string) => elements.get(selector),
    querySelectorAll: () => [main, alreadyInert],
    addEventListener(name: string, handler: Handler) { this.handlers.set(name, handler); },
  };
  runInNewContext(script!, { document, HTMLElement: ElementFixture, HTMLButtonElement: ElementFixture, Element: ElementFixture,
    window: { matchMedia: (query: string) => ({ matches: query.includes('max-width') || reduced, addEventListener() {} }) },
    getComputedStyle: () => ({ getPropertyValue: () => time }), setTimeout, clearTimeout });
  const click = () => toggle.handlers.get('click')!({ preventDefault() {} });
  const escape = () => document.handlers.get('keydown')!({ key: 'Escape', preventDefault() {} });
  return { toggle, nav, panel, main, alreadyInert, document, firstLink, click, escape };
}

afterEach(() => vi.useRealTimers());

describe('actual navigation controller', () => {
  it.each([false, true])('Escape restores focus without requesting scroll (reduced motion: %s)', reduced => {
    const menu = navigation('.26s', reduced);
    menu.click();
    expect(menu.toggle.getAttribute('aria-expanded')).toBe('true');
    expect(menu.document.activeElement).toBe(menu.firstLink);
    expect(menu.main.inert).toBe(true);
    menu.escape();
    expect(menu.toggle.focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(menu.document.activeElement).toBe(menu.toggle);
    expect(menu.toggle.getAttribute('aria-expanded')).toBe('false');
    expect(menu.document.documentElement.dataset.navigationOpen).toBeUndefined();
    expect(menu.main.inert).toBe(false);
    expect(menu.alreadyInert.inert).toBe(true);
    if (reduced) expect(menu.panel.hidden).toBe(true);
    else { expect(menu.panel.inert).toBe(true); expect(menu.panel.hidden).toBe(false); }
  });

  it.each(['260ms', '.26s'])('keeps the close transition alive for its full CSS duration: %s', time => {
    const menu = navigation(time);
    menu.click(); menu.escape();
    vi.advanceTimersByTime(259);
    expect(menu.panel.hidden).toBe(false);
    vi.advanceTimersByTime(1);
    expect(menu.panel.hidden).toBe(true);
    expect(menu.nav.hidden).toBe(true);
    expect(menu.panel.inert).toBe(false);
  });

  it('cancels a pending close when the menu is reopened', () => {
    const menu = navigation();
    menu.click(); menu.escape(); vi.advanceTimersByTime(100); menu.click();
    vi.advanceTimersByTime(300);
    expect(menu.panel.hidden).toBe(false);
    expect(menu.panel.inert).toBe(false);
    expect(menu.main.inert).toBe(true);
    expect(menu.toggle.getAttribute('aria-label')).toBe('Close navigation');
  });
});
