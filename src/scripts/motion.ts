const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

// Content is visible by default. Only animate elements as they enter the viewport.
if (!preference.matches && targets.length > 0) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const target = entry.target;
      void import('gsap').then(({ gsap }) => {
        if (preference.matches) return;
        const animation = gsap.fromTo(target, { y: 20, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.7, ease: 'power2.out', clearProps: 'all' });
        const stop = () => { animation.progress(1); animation.kill(); };
        preference.addEventListener('change', stop, { once: true });
      }).catch(() => { /* A failed enhancement must leave content available. */ });
    }
  }, { threshold: 0.1 });
  targets.forEach((target) => observer.observe(target));
}
