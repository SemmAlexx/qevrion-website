const section = document.querySelector<HTMLElement>('[data-cinematic-story]');
if (section) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let loading: Promise<unknown> | undefined;
  const load = () => {
    if (preference.matches) { if (!loading) section.dataset.motion = 'reduced'; return; }
    if (!visible || loading) return;
    // No new animation engine or WebGL startup dependency in the first view.
    observer.disconnect();
    loading = import('./cinematic-motion').then(({ setupStory }) => setupStory(section)).catch(() => {
      section.dataset.motion = 'unavailable'; // Static content/links remain usable.
    });
  };
  const observer = new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    load();
  }, { threshold: 0.01 });
  preference.addEventListener('change', load);
  observer.observe(section);
  load();
}
