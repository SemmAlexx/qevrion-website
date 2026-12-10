const root = document.querySelector<HTMLElement>('[data-motion-prototype]');
if (root) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const lifecycle = new AbortController();
  let disposed = false;
  let pending = false;
  let cleanup: (() => void) | undefined;
  const load = async () => {
    if (disposed || pending || cleanup) return;
    if (preference.matches) { root.dataset.state = 'reduced'; return; }
    pending = true;
    performance.mark('qevrion:prototype:engine-request');
    try {
      const { setupPrototype } = await import('./prototype-orchestrator');
      if (!disposed) {
        cleanup = setupPrototype(root);
        performance.mark('qevrion:prototype:engine-ready');
        performance.measure('qevrion:prototype:engine-load', 'qevrion:prototype:engine-request', 'qevrion:prototype:engine-ready');
      }
    } catch { if (!disposed) root.dataset.state = 'unavailable'; }
    finally { pending = false; }
  };
  const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void load(); } });
  observer.observe(root);
  preference.addEventListener('change', () => { if (!preference.matches) void load(); }, { signal: lifecycle.signal });
  const stop = () => { disposed = true; observer.disconnect(); cleanup?.(); lifecycle.abort(); };
  // BFCache keeps a document alive; resume is preferable to tearing it down.
  window.addEventListener('pagehide', event => { if (!event.persisted) stop(); }, { signal: lifecycle.signal });
  document.addEventListener('astro:before-swap', stop, { once: true, signal: lifecycle.signal });
}
