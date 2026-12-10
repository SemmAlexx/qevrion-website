import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, Color, PerspectiveCamera, type DirectionalLight } from 'three';
import { Sculpture } from './HeroScene';
import { applyHeroFraming, type HeroFraming } from '../lib/hero-framing';
import { installSceneStateProbe } from '../lib/scene-state';
import { clampProgress, STORY_PROGRESS } from '../lib/story-progress';

interface Props { running: boolean; onReady: () => void; onError: () => void }

function Passage({ running, onReady, onError }: Props) {
  const { camera, gl, scene, size, invalidate } = useThree();
  const target = useRef(0);
  const ready = useRef(false);
  const film = useRef<(HeroFraming & { baseOffsetX: number }) | null>(null);
  const light = useRef<DirectionalLight>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 }, passage: { value: 0 }, tint: { value: new Color('#d7ab7c') } }), []);
  useEffect(() => { film.current = null; invalidate(); }, [size.width, size.height, invalidate]);
  useEffect(() => {
    const section = gl.domElement.closest<HTMLElement>('[data-cinematic-story]');
    const progress = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'number') { target.current = clampProgress(event.detail); if (running) invalidate(); }
    };
    target.current = clampProgress(Number(section?.dataset.progress ?? 0));
    section?.addEventListener(STORY_PROGRESS, progress);
    const lost = (event: Event) => { event.preventDefault(); onError(); };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => { section?.removeEventListener(STORY_PROGRESS, progress); gl.domElement.removeEventListener('webglcontextlost', lost); };
  }, [gl, invalidate, onError, running]);
  useEffect(() => installSceneStateProbe(gl, scene, camera, invalidate), [gl, scene, camera, invalidate]);
  useFrame((_, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    if (!film.current) {
      const poster = gl.domElement.closest('[data-cinematic-story]')?.querySelector('.story-planet-frame');
      if (!poster) return;
      const bounds = poster.getBoundingClientRect();
      const canvas = gl.domElement.getBoundingClientRect();
      if (!bounds.width || !bounds.height || !size.width || !size.height) return;
      film.current = { fullWidth: bounds.width, fullHeight: bounds.height, offsetX: canvas.left - bounds.left,
        baseOffsetX: canvas.left - bounds.left, offsetY: canvas.top - bounds.top, width: size.width, height: size.height };
    }
    if (running || !ready.current) {
      const progress = target.current;
      camera.position.set(progress * 1.1, 0.8 + progress * 0.35, 8 + progress * 1.8);
      camera.lookAt(0, 0, 0);
      film.current.offsetX = film.current.baseOffsetX + film.current.fullWidth * 0.08 * progress;
      uniforms.passage.value = progress;
      if (light.current) light.current.intensity = 0.2 + progress * 0.65;
    }
    applyHeroFraming(camera, film.current);
    if (running) uniforms.time.value += Math.min(delta, 0.05);
    if (!ready.current) { ready.current = true; requestAnimationFrame(onReady); }
  }, -1);
  return <>
    <directionalLight ref={light} position={[1, 2, 5]} color="#f4d5ad" intensity={0.2} />
    <mesh position={[0, -0.7, -4]}>
      <planeGeometry args={[22, 12]} />
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending}
        vertexShader={`varying vec2 lightUv; void main(){ lightUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`uniform float time; uniform float passage; uniform vec3 tint; varying vec2 lightUv;
          void main(){
            float wave = 0.46 + sin(lightUv.x*5.0 + time*0.12)*0.055 + sin(lightUv.x*9.0-time*0.08)*0.018;
            float ribbon = exp(-abs(lightUv.y-wave)*36.0);
            float edge = smoothstep(0.0,0.2,lightUv.x)*(1.0-smoothstep(0.7,1.0,lightUv.x));
            gl_FragColor=vec4(tint,ribbon*edge*passage*0.12);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`} />
    </mesh>
  </>;
}

export default function StoryScene(props: Props) {
  return <div className="story-canvas">
    <Canvas camera={{ position: [0, 0.8, 8], fov: 43, aspect: 1 }} dpr={1} frameloop={props.running ? 'always' : 'demand'} gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
      <ambientLight intensity={0.5} color="#c1c4cc" />
      <Sculpture running={props.running} mirrored={false} />
      <Passage {...props}/>
    </Canvas>
  </div>;
}
