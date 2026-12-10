import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SceneBoundary } from './HeroExperience';
import { STORY_MOTION } from '../lib/story-progress';

const Scene = lazy(() => import('./StoryScene'));

export default function StoryExperience() {
  const root = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [status, setStatus] = useState<'poster' | 'ready' | 'error'>('poster');
  useEffect(() => {
    const section = root.current?.closest<HTMLElement>('[data-cinematic-story]');
    if (!section) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const update = () => {
      setReduced(preference.matches);
      setVisible(inView && !document.hidden);
      setEnabled(current => !preference.matches && (current || inView));
      if (preference.matches) setStatus('poster');
    };
    const observer = new IntersectionObserver(([entry]) => { inView = Boolean(entry?.isIntersecting); update(); });
    if (root.current) observer.observe(root.current);
    const pause = (event: Event) => { if (event instanceof CustomEvent && typeof event.detail === 'boolean') setPaused(event.detail); };
    section.addEventListener(STORY_MOTION, pause);
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => { observer.disconnect(); section.removeEventListener(STORY_MOTION, pause); preference.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, []);
  useEffect(() => {
    const section = root.current?.closest<HTMLElement>('[data-cinematic-story]');
    if (section) section.dataset.scene = enabled && status === 'ready' ? 'ready' : 'poster';
  }, [enabled, status]);
  return <div className="story-experience" ref={root} data-state={status} aria-hidden="true">
    {enabled && status !== 'error' && <SceneBoundary onError={() => setStatus('error')}><Suspense fallback={null}>
      <Scene running={visible && !paused && !reduced} onReady={() => setStatus('ready')} onError={() => setStatus('error')} />
    </Suspense></SceneBoundary>}
  </div>;
}
