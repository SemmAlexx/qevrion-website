// Native, finite animations. No timer loop, third-party preview or fake UI.
export function animatePreview(panel: HTMLElement, mobile: boolean, replay: boolean): void {
  const media = panel.querySelector('img');
  panel.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  if (replay && media) {
    const direction = panel.dataset.category === 'automation' || panel.dataset.category === 'desktop' ? -1 : 1;
    media.animate([{ transform: 'scale(1)' }, { transform: `scale(1.055) translateX(${direction * (mobile ? 1 : 2)}%)` }, { transform: 'scale(1)' }],
      { duration: mobile ? 1200 : 1800, easing: 'cubic-bezier(.22,1,.36,1)' });
  } else {
    panel.animate([{ opacity: 0.55, transform: `translateY(${mobile ? 7 : 14}px)` }, { opacity: 1, transform: 'none' }],
      { duration: mobile ? 220 : 360, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
}
