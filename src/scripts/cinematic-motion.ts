import { gsap } from 'gsap';
import { STORY_MOTION, STORY_PROGRESS, storyProgress } from '../lib/story-progress';

export function setupStory(section: HTMLElement): void {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 900px)');
  const button = section.querySelector<HTMLButtonElement>('[data-story-motion]');
  const stage = section.querySelector<HTMLElement>('.story-stage');
  const poster = section.querySelector<HTMLElement>('.story-planet-image');
  const plate = section.querySelector<HTMLElement>('.story-interface');
  if (!stage || !poster || !plate || !button) return;
  let paused = false;
  let active = false;
  let frame = 0;
  let timeline: gsap.core.Timeline | undefined;
  const reveals = new Set<gsap.core.Tween>();
  let revealObserver: IntersectionObserver | undefined;
  const progress = (value: number) => {
    section.dataset.progress = value.toFixed(4);
    section.dispatchEvent(new CustomEvent(STORY_PROGRESS, { detail: value }));
  };
  const update = () => {
    frame = 0;
    if (!active || paused || preference.matches) return;
    const bounds = (mobile.matches ? stage : section).getBoundingClientRect();
    const value = storyProgress(bounds.top, bounds.height + (mobile.matches ? innerHeight * 0.4 : 0), innerHeight, mobile.matches);
    timeline?.progress(value);
    progress(value);
  };
  const schedule = () => { if (!frame && active && !paused && !preference.matches) frame = requestAnimationFrame(update); };
  const finishReveals = () => {
    reveals.forEach(animation => { animation.progress(1); animation.kill(); });
    reveals.clear();
  };
  const configure = () => {
    cancelAnimationFrame(frame); frame = 0;
    revealObserver?.disconnect();
    finishReveals();
    timeline?.kill();
    gsap.set([poster, plate], { clearProps: 'transform,opacity' });
    button.hidden = preference.matches;
    button.textContent = paused ? 'Play cinematic motion' : 'Pause cinematic motion';
    button.setAttribute('aria-pressed', String(paused));
    section.dataset.motion = preference.matches ? 'reduced' : paused ? 'paused' : 'running';
    section.dispatchEvent(new CustomEvent(STORY_MOTION, { detail: paused || preference.matches }));
    if (preference.matches) { progress(0); return; }
    timeline = gsap.timeline({ paused: true })
      .fromTo(poster, { scale: 1, xPercent: 0 }, { scale: 0.82, xPercent: -8, duration: 1, ease: 'none' }, 0)
      .fromTo(plate, { y: mobile.matches ? 16 : 38, rotationY: mobile.matches ? 0 : -9 }, { y: 0, rotationY: 0, duration: 0.55, ease: 'none' }, 0.35);
    if (!paused) {
      revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          revealObserver?.unobserve(entry.target);
          const target = entry.target;
          const lines = Array.from(target.parentElement?.parentElement?.querySelectorAll('[data-kinetic]') ?? []);
          const animation = gsap.fromTo(target, { yPercent: 85, opacity: 0.6 },
            { yPercent: 0, opacity: 1, delay: Math.max(0, lines.indexOf(target)) * 0.065, duration: mobile.matches ? 0.48 : 0.7, ease: 'power3.out', clearProps: 'transform,opacity', onComplete: () => reveals.delete(animation) });
          reveals.add(animation);
        });
      }, { threshold: 0.3 });
      section.querySelectorAll('[data-kinetic]').forEach(target => revealObserver!.observe(target));
    }
    schedule();
  };
  button.addEventListener('click', () => {
    paused = !paused;
    // Freeze the current passage, but finish text so meaning never waits.
    finishReveals(); revealObserver?.disconnect();
    button.textContent = paused ? 'Play cinematic motion' : 'Pause cinematic motion';
    button.setAttribute('aria-pressed', String(paused));
    section.dataset.motion = paused ? 'paused' : 'running';
    section.dispatchEvent(new CustomEvent(STORY_MOTION, { detail: paused }));
    if (!paused) schedule();
  });
  new IntersectionObserver(entries => {
    active = Boolean(entries[0]?.isIntersecting) && !document.hidden;
    if (active) schedule(); else { cancelAnimationFrame(frame); frame = 0; }
  }).observe(section);
  document.addEventListener('visibilitychange', () => {
    const bounds = section.getBoundingClientRect();
    active = !document.hidden && bounds.bottom > 0 && bounds.top < innerHeight;
    if (active) schedule(); else { cancelAnimationFrame(frame); frame = 0; }
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  preference.addEventListener('change', configure);
  mobile.addEventListener('change', configure);
  configure();
}
