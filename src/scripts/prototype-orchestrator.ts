import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { journeyFrame, motionProfile, PROTOTYPE_FRAME, PROTOTYPE_MOTION } from '../lib/prototype-motion';

gsap.registerPlugin(ScrollTrigger);

export function setupPrototype(root: HTMLElement): () => void {
  const button = root.querySelector<HTMLButtonElement>('[data-prototype-pause]')!;
  const sequence = root.querySelector<HTMLElement>('.prototype-sequence')!;
  const poster = root.querySelector<HTMLElement>('.prototype-poster')!;
  const plate = root.querySelector<HTMLElement>('.prototype-interface')!;
  const media = gsap.matchMedia();
  const lifetime = new AbortController();
  let paused = false;
  let suspend = () => {};

  media.add({ mobile: '(max-width: 900px), (max-height: 600px)', desktop: '(min-width: 901px) and (min-height: 601px)', reduce: '(prefers-reduced-motion: reduce)' }, context => {
    const reduced = Boolean(context.conditions?.reduce);
    const profile = motionProfile(innerWidth, devicePixelRatio, false, 8, innerHeight);
    const progress = { value: 0 };
    const reveals = new Set<gsap.core.Tween>();
    let timeline: gsap.core.Timeline | undefined;
    let observer: IntersectionObserver | undefined;
    const emit = (value: number) => {
      const frame = journeyFrame(value, profile);
      root.dataset.progress = frame.progress.toFixed(4);
      root.dataset.chapter = String(frame.chapter);
      root.dispatchEvent(new CustomEvent(PROTOTYPE_FRAME, { detail: frame.progress }));
      root.querySelectorAll('[data-prototype-nav]').forEach((link, index) => {
        if (index === frame.chapter) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
      });
      gsap.set(poster, { scale: frame.posterScale, xPercent: -frame.offset * 100 });
      if (!profile.mobile) gsap.set(plate, { y: frame.plateY, rotationY: frame.plateRotation, transformPerspective: 1000 });
    };
    const finishText = () => { reveals.forEach(tween => { tween.progress(1); tween.kill(); }); reveals.clear(); };
    const setMotion = () => {
      const stopped = paused || reduced || document.hidden;
      root.dataset.paused = String(paused);
      root.dataset.state = reduced ? 'reduced' : paused ? 'paused' : document.hidden ? 'suspended' : 'running';
      button.hidden = reduced;
      button.textContent = paused ? 'Play sequence' : 'Pause sequence';
      button.setAttribute('aria-pressed', String(paused));
      if (stopped) { timeline?.scrollTrigger?.disable(false); timeline?.pause(); finishText(); }
      else timeline?.scrollTrigger?.enable(false, true);
      root.dispatchEvent(new CustomEvent(PROTOTYPE_MOTION, { detail: stopped }));
    };
    if (reduced) {
      gsap.set([poster, plate], { clearProps: 'transform' });
      emit(0);
      gsap.set([poster, plate], { clearProps: 'transform' });
    } else {
      timeline = gsap.timeline({ scrollTrigger: { id: 'qevrion-prototype', trigger: sequence,
        start: () => `top top+=${document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0}`,
        end: 'bottom bottom', pin: false, scrub: profile.scrub, invalidateOnRefresh: true },
      onUpdate: () => { if (!paused && !document.hidden) emit(progress.value); } })
        .to(progress, { value: 1, duration: 1, ease: 'none' });
      observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer?.unobserve(entry.target);
        if (paused) return;
        const tween = gsap.fromTo(entry.target, { y: entry.target.matches('[data-prototype-type]') ? 12 : 22 },
          { y: 0, duration: profile.revealSeconds, ease: 'power3.out', clearProps: 'transform', onComplete: () => reveals.delete(tween) });
        reveals.add(tween);
      }), { threshold: 0.15 });
      root.querySelectorAll('[data-prototype-type], [data-showcase] .showcase-heading, [data-showcase] .showcase-layout').forEach(element => observer!.observe(element));
      emit(progress.value);
    }
    suspend = setMotion;
    setMotion();
    const size = new ResizeObserver(() => timeline?.scrollTrigger?.refresh());
    size.observe(sequence);
    void document.fonts.ready.then(() => { if (!lifetime.signal.aborted) timeline?.scrollTrigger?.refresh(); });
    return () => {
      observer?.disconnect(); size.disconnect(); finishText(); timeline?.scrollTrigger?.kill(); timeline?.kill();
      gsap.set([poster, plate], { clearProps: 'transform' });
      suspend = () => {};
    };
  }, root);
  button.addEventListener('click', () => { paused = !paused; suspend(); }, { signal: lifetime.signal });
  document.addEventListener('visibilitychange', () => suspend(), { signal: lifetime.signal });
  return () => { lifetime.abort(); media.revert(); root.dataset.state = 'disposed'; };
}
