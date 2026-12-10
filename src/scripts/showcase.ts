document.querySelectorAll<HTMLElement>('[data-showcase]').forEach(root => {
  const selection = root.querySelector<HTMLElement>('.showcase-selection');
  const tabs = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-showcase-select]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-showcase-panel]'));
  if (!selection || !tabs.length || tabs.length !== panels.length) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 900px)');
  let active = 0;
  let sequence = 0;
  const animate = async (panel: HTMLElement, replay = false) => {
    const current = ++sequence;
    if (preference.matches) return;
    try {
      const { animatePreview } = await import('./showcase-motion');
      if (sequence === current && !preference.matches && panels[active] === panel) animatePreview(panel, mobile.matches, replay);
    } catch { /* Selection/content never depends on the animation module. */ }
  };
  const select = (index: number, focus = false, motion = true) => {
    active = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, position) => {
      tab.setAttribute('aria-selected', String(position === active));
      tab.tabIndex = position === active ? 0 : -1;
      panels[position]!.hidden = position !== active;
    });
    root.dataset.active = tabs[active]!.dataset.showcaseSelect;
    const announcement = root.querySelector('.showcase-announcement');
    if (announcement) announcement.textContent = panels[active]!.querySelector('h3')?.textContent ?? '';
    if (focus) { tabs[active]!.focus({ preventScroll: true }); tabs[active]!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if (motion) void animate(panels[active]!);
  };
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index]!.id);
    panels[index]!.setAttribute('role', 'tabpanel');
    panels[index]!.setAttribute('aria-labelledby', tab.id);
    panels[index]!.tabIndex = 0;
    tab.addEventListener('click', event => { event.preventDefault(); select(index); });
    tab.addEventListener('keydown', event => {
      const next = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault(); select(next, true);
    });
  });
  selection.setAttribute('role', 'tablist');
  const orientation = () => selection.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical');
  orientation(); mobile.addEventListener('change', orientation);
  root.dataset.enhanced = 'true';
  const fromHash = () => {
    const index = panels.findIndex(panel => `#${panel.id}` === location.hash);
    select(index < 0 ? 0 : index, false, false);
  };
  fromHash(); window.addEventListener('hashchange', fromHash);
  const reduce = () => {
    root.querySelectorAll<HTMLButtonElement>('[data-preview-button]').forEach(button => { button.hidden = preference.matches; });
    if (preference.matches) panels.forEach(panel => {
      panel.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    });
  };
  reduce(); preference.addEventListener('change', reduce);
  root.querySelectorAll<HTMLButtonElement>('[data-preview-button]').forEach(button => {
    button.addEventListener('click', () => { void animate(panels[active]!, true); });
  });
});
