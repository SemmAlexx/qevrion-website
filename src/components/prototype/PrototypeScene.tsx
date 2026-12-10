import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Mesh, MeshStandardMaterial, PerspectiveCamera, type DirectionalLight } from 'three';
import { Sculpture } from '../HeroScene';
import { applyHeroFraming, type HeroFraming } from '../../lib/hero-framing';
import { CORE_NAME, installSceneStateProbe, SCENE_STATE_REQUEST } from '../../lib/scene-state';
import { journeyFrame, PROTOTYPE_FRAME, type MotionProfile } from '../../lib/prototype-motion';
import { FrameMetrics } from '../../lib/prototype-metrics';

interface Props { running: boolean; profile: MotionProfile; onReady: () => void; onError: () => void }
function CameraJourney({ running, profile, onReady, onError }: Props) {
  const { gl, camera, scene, size, invalidate } = useThree();
  const film = useRef<(HeroFraming & { baseX: number }) | null>(null);
  const pose = useRef(journeyFrame(0, profile));
  const ready = useRef(false);
  const readyFrame = useRef(0);
  const light = useRef<DirectionalLight>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const metrics = useRef(new FrameMetrics());
  useEffect(() => { film.current = null; invalidate(); }, [size.width, size.height, profile.mobile, invalidate]);
  useEffect(() => installSceneStateProbe(gl, scene, camera, invalidate), [gl, scene, camera, invalidate]);
  useEffect(() => {
    const root = gl.domElement.closest<HTMLElement>('[data-motion-prototype]');
    const stage = gl.domElement.closest<HTMLElement>('.prototype-stage');
    const lifetime = new AbortController();
    pose.current = journeyFrame(ready.current ? pose.current.progress : Number(root?.dataset.progress ?? 0), profile);
    const frame = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'number') { pose.current = journeyFrame(event.detail, profile); invalidate(); }
    };
    const move = (event: PointerEvent) => {
      if (profile.mobile || event.pointerType !== 'mouse' || !stage) return;
      const bounds = stage.getBoundingClientRect();
      pointer.current = { x: (event.clientX - bounds.left) / bounds.width - 0.5, y: (event.clientY - bounds.top) / bounds.height - 0.5 };
      invalidate(); // Manual input still works while automatic motion is paused.
    };
    const clear = () => { pointer.current = { x: 0, y: 0 }; invalidate(); };
    root?.addEventListener(PROTOTYPE_FRAME, frame, { signal: lifetime.signal });
    stage?.addEventListener('pointermove', move, { passive: true, signal: lifetime.signal });
    stage?.addEventListener('pointerleave', clear, { signal: lifetime.signal });
    // The shared probe opts in once. Explicit prototype requests also need a
    // fresh demand frame; observing state must never start an animation loop.
    gl.domElement.addEventListener(SCENE_STATE_REQUEST, () => invalidate(), { signal: lifetime.signal });
    gl.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); onError(); }, { signal: lifetime.signal });
    gl.domElement.addEventListener('qevrion:prototype-metrics-request', () => {
      const mesh = scene.getObjectByName(CORE_NAME)?.children.find(child => child instanceof Mesh);
      const material = mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial ? mesh.material : undefined;
      const image = material?.map?.image as { width?: number; height?: number } | undefined;
      gl.domElement.dispatchEvent(new CustomEvent('qevrion:prototype-metrics', { detail: Object.freeze({ ...metrics.current.snapshot(),
        dpr: gl.getPixelRatio(), drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles,
        textureWidth: image?.width ?? 0, textureHeight: image?.height ?? 0,
        planetRadius: mesh instanceof Mesh ? mesh.geometry.boundingSphere?.radius ?? 0 : 0,
        frameWidth: film.current?.fullWidth ?? 0, cameraDistance: camera.position.length(),
        fov: camera instanceof PerspectiveCamera ? camera.fov : 0 }) }));
    }, { signal: lifetime.signal });
    return () => { lifetime.abort(); cancelAnimationFrame(readyFrame.current); };
  }, [gl, camera, scene, invalidate, onError, profile.mobile]);
  useFrame((_, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    if (!film.current) {
      const poster = gl.domElement.closest('[data-motion-prototype]')?.querySelector('.prototype-planet-frame');
      if (!poster) return;
      const bounds = poster.getBoundingClientRect(); const canvas = gl.domElement.getBoundingClientRect();
      if (!bounds.width || !bounds.height || !size.width || !size.height) return;
      film.current = { fullWidth: bounds.width, fullHeight: bounds.height, baseX: canvas.left - bounds.left,
        offsetX: canvas.left - bounds.left, offsetY: canvas.top - bounds.top, width: size.width, height: size.height };
    }
    camera.position.set(...pose.current.camera);
    camera.lookAt(pointer.current.x * 0.12, pointer.current.y * -0.08, 0);
    film.current.offsetX = film.current.baseX + film.current.fullWidth * pose.current.offset;
    applyHeroFraming(camera, film.current);
    if (light.current) light.current.intensity = pose.current.light;
    // Read-only acknowledgement from the frame that actually uses these props,
    // rather than the earlier orchestrator DOM update or React state enqueue.
    const motion = running ? 'running' : 'paused';
    if (gl.domElement.dataset.motion !== motion) gl.domElement.dataset.motion = motion;
    if (running) metrics.current.record(delta * 1000);
    if (!ready.current) { ready.current = true; readyFrame.current = requestAnimationFrame(onReady); }
  }, -1);
  return <directionalLight ref={light} position={[-3, 4, 4]} intensity={0.25} color="#a0b5c7"/>;
}
export default function PrototypeScene(props: Props) {
  return <div className="prototype-canvas"><Canvas camera={{ position: [0, 0.8, 8], fov: 43, aspect: 1 }} dpr={props.profile.dpr}
    frameloop={props.running ? 'always' : 'demand'} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
    <ambientLight intensity={0.5} color="#c1c4cc"/>
    <Sculpture running={props.running} mirrored={false}/>
    <CameraJourney {...props}/>
  </Canvas></div>;
}
