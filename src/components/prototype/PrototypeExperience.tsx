import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { SceneBoundary } from '../HeroExperience';
import { motionProfile, PROTOTYPE_MOTION } from '../../lib/prototype-motion';

const Scene = lazy(() => import('./PrototypeScene'));

export default function PrototypeExperience() {
  const root = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [presented, setPresented] = useState(false);
  const [status, setStatus] = useState<'poster' | 'ready' | 'error'>('poster');
  const [profile, setProfile] = useState(motionProfile(390));
  const ready = useCallback(() => {
    performance.mark('qevrion:prototype:first-render');
    if (performance.getEntriesByName('qevrion:prototype:engine-ready').length) {
      performance.measure('qevrion:prototype:engine-to-render', 'qevrion:prototype:engine-ready', 'qevrion:prototype:first-render');
    }
    setStatus('ready');
  }, []);
  const failed = useCallback(() => setStatus('error'), []);
  useEffect(() => {
    const section = root.current?.closest<HTMLElement>('[data-motion-prototype]');
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const lifetime = new AbortController();
    let inView = false;
    let frame = 0;
    const update = () => {
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      setProfile(motionProfile(innerWidth, devicePixelRatio, connection?.saveData, navigator.hardwareConcurrency, innerHeight));
      setActive(inView && !document.hidden);
      cancelAnimationFrame(frame);
      const orchestrated = ['running', 'paused', 'suspended'].includes(section?.dataset.state ?? '');
      if (preference.matches || !orchestrated) { setEnabled(false); setStatus('poster'); return; }
      if (inView) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setEnabled(true)); });
    };
    const pause = (event: Event) => { if (event instanceof CustomEvent && typeof event.detail === 'boolean') setPaused(event.detail); };
    const observer = new IntersectionObserver(([entry]) => { inView = Boolean(entry?.isIntersecting); update(); });
    const stateObserver = new MutationObserver(update);
    if (root.current) observer.observe(root.current);
    if (section) stateObserver.observe(section, { attributes: true, attributeFilter: ['data-state'] });
    section?.addEventListener(PROTOTYPE_MOTION, pause, { signal: lifetime.signal });
    setPaused(section?.dataset.paused === 'true');
    preference.addEventListener('change', update, { signal: lifetime.signal });
    document.addEventListener('visibilitychange', update, { signal: lifetime.signal });
    window.addEventListener('resize', update, { signal: lifetime.signal });
    update();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); stateObserver.disconnect(); lifetime.abort(); };
  }, []);
  useEffect(() => {
    const stage = root.current?.closest<HTMLElement>('.prototype-stage');
    if (stage) stage.dataset.scene = enabled && status === 'ready' ? 'ready' : 'poster';
    setPresented(false);
    if (!enabled || status !== 'ready') return;
    const duration = root.current ? parseFloat(getComputedStyle(root.current).getPropertyValue('--q-duration-handoff')) : 800;
    const timer = setTimeout(() => setPresented(true), Number.isFinite(duration) ? duration : 800);
    return () => clearTimeout(timer);
  }, [enabled, status]);
  return <div className="prototype-renderer" ref={root} aria-hidden="true" data-state={status}>
    {enabled && status !== 'error' && <SceneBoundary onError={failed}><Suspense fallback={null}>
      <Scene running={active && !paused && presented} profile={profile} onReady={ready} onError={failed}/>
    </Suspense></SceneBoundary>}
  </div>;
}
