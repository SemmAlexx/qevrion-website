import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

const Scene = lazy(() => import('./HeroScene'));

export class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function HeroExperience() {
  const root = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<'poster' | 'loading' | 'ready' | 'error'>('poster');
  const [reduced, setReduced] = useState(true);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [presented, setPresented] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [reset, setReset] = useState(0);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let activationFrame: number | undefined;
    const cancelActivation = () => {
      if (activationFrame !== undefined) cancelAnimationFrame(activationFrame);
      activationFrame = undefined;
    };
    const update = () => {
      setReduced(preference.matches);
      cancelActivation();
      if (!preference.matches) {
        // Give the static hero a rendering opportunity before loading 3D.
        // Explicit activation below remains immediate.
        activationFrame = requestAnimationFrame(() => {
          activationFrame = requestAnimationFrame(() => {
            activationFrame = undefined;
            if (!preference.matches) setEnabled(true);
          });
        });
      }
    };
    update();
    preference.addEventListener('change', update);
    const element = root.current;
    let inView = true;
    const visibility = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = Boolean(entry?.isIntersecting); visibility(); });
    if (element) observer.observe(element);
    document.addEventListener('visibilitychange', visibility);
    return () => { cancelActivation(); observer.disconnect(); preference.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
  }, []);

  useEffect(() => {
    if (status !== 'ready') { setPresented(false); return; }
    const duration = root.current ? Number.parseFloat(getComputedStyle(root.current).getPropertyValue('--q-duration-handoff')) || 0 : 0;
    const timer = window.setTimeout(() => setPresented(true), reduced ? 0 : duration);
    return () => window.clearTimeout(timer);
  }, [status, reduced]);

  const activate = () => { setEnabled(true); setStatus('loading'); };
  return (
    <div className="hero-experience" ref={root} data-state={status} data-presented={presented}>
      {enabled && status !== 'error' && <SceneBoundary onError={() => setStatus('error')}>
        <Suspense fallback={null}>
          <Scene running={!paused && !reduced && visible && presented} rotation={rotation} reset={reset} onReady={() => setStatus('ready')} onError={() => setStatus('error')} />
        </Suspense>
      </SceneBoundary>}
      <div className="scene-controls" role="group" aria-label="Interactive orbital sculpture controls" data-ready={status === 'ready'}>
        {status === 'ready' ? <>
          <button type="button" onClick={() => setRotation((value) => value - Math.PI / 6)} aria-label="Rotate sculpture left">←</button>
          <button type="button" onClick={() => setRotation((value) => value + Math.PI / 6)} aria-label="Rotate sculpture right">→</button>
          <button type="button" onClick={() => { setRotation(0); setReset((value) => value + 1); }} aria-label="Reset sculpture view">↺</button>
          {!reduced && <button className="motion-toggle" type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>{paused ? 'Play motion' : 'Pause motion'}</button>}
        </> : !enabled && <button className="activate-scene" type="button" onClick={activate}>Explore in 3D <span aria-hidden="true">↗</span></button>}
      </div>
      <span className="scene-hint" aria-live="polite">{status === 'ready' ? 'DRAG TO EXPLORE · SCROLL TO DISCOVER' : status === 'error' ? 'STATIC VIEW · 3D UNAVAILABLE ON THIS DEVICE' : enabled ? 'PLANETARY VIEW · LOADING 3D' : 'CINEMATIC INTELLIGENCE · STILL VIEW'}</span>
    </div>
  );
}
