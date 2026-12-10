import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, Color, Group, MathUtils, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, TextureLoader, type DirectionalLight } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CORE_NAME, SCULPTURE_NAME, installSceneStateProbe } from '../lib/scene-state';
import surfaceUrl from '../assets/cinematic/planet-surface.webp?url';
import { applyHeroFraming, type HeroFraming } from '../lib/hero-framing';

interface Props { running: boolean; rotation: number; reset: number; onReady: () => void; onError: () => void }

function Framing() {
  const { camera, gl, size, invalidate } = useThree();
  const frame = useRef<HeroFraming | null>(null);
  useEffect(() => { frame.current = null; invalidate(); }, [camera, size.width, size.height, invalidate]);
  useFrame(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    if (!frame.current) {
      // Measure after the canvas is attached, immediately before a real render.
      // No DOM reads or allocations occur on subsequent animation frames.
      const poster = gl.domElement.closest('.hero')?.querySelector('.planet-poster-frame');
      if (!poster) return;
      const bounds = poster.getBoundingClientRect();
      const canvas = gl.domElement.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0 || canvas.width <= 0) return;
      frame.current = { fullWidth: bounds.width, fullHeight: bounds.height,
        offsetX: canvas.left - bounds.left, offsetY: canvas.top - bounds.top,
        width: size.width, height: size.height };
    }
    applyHeroFraming(camera, frame.current);
  }, -1);
  return null;
}

function Controls({ running, rotation, reset }: Pick<Props, 'running' | 'rotation' | 'reset'>) {
  const { camera, gl, invalidate } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  useEffect(() => {
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = false;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.78;
    const render = () => invalidate();
    controls.addEventListener('change', render);
    return () => { controls.removeEventListener('change', render); controls.dispose(); };
  }, [controls, invalidate]);
  useEffect(() => {
    camera.position.set(Math.sin(rotation) * 8, 0.8, Math.cos(rotation) * 8);
    controls.target.set(0, 0, 0);
    controls.update();
    invalidate();
  }, [camera, controls, rotation, reset, invalidate]);
  useFrame(() => { if (running) controls.update(); });
  return null;
}

export function Sculpture({ running, mirrored }: { running: boolean; mirrored?: boolean }) {
  const group = useRef<Group>(null);
  const core = useRef<Group>(null);
  const light = useRef<DirectionalLight>(null);
  const phase = useRef(0);
  const source = useLoader(TextureLoader, surfaceUrl);
  // Instances may use different crops/lighting. Never mutate a shared cached
  // texture when the lower storytelling scene enters or leaves the viewport.
  const surface = useMemo(() => source.clone(), [source]);
  const { invalidate, size } = useThree();
  const mobile = mirrored ?? size.width <= 900;
  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(() => {
    surface.colorSpace = SRGBColorSpace;
    surface.wrapS = RepeatWrapping;
    surface.repeat.x = mobile ? -1 : 1;
    surface.offset.x = mobile ? 1 : 0;
    surface.needsUpdate = true;
    invalidate();
  }, [surface, invalidate, mobile]);
  const atmosphere = useMemo(() => ({
    warm: { value: new Color('#ffe0b6') },
    cool: { value: new Color('#8da5b7') },
    warmSide: { value: mobile ? -1 : 1 },
  }), [mobile]);
  const particles = useMemo(() => {
    // Deterministic point cloud; no per-frame allocations or hydration randomness.
    const points = new Float32Array(70 * 3);
    for (let index = 0; index < 70; index++) {
      const angle = index * 2.399963;
      const radius = 2.7 + (index % 11) * 0.11;
      points[index * 3] = Math.cos(angle) * radius;
      points[index * 3 + 1] = Math.sin(angle) * radius;
      points[index * 3 + 2] = Math.sin(index * 13.7) * 1.8;
    }
    return points;
  }, []);
  useFrame((_, delta) => {
    if (!running) return;
    const step = Math.min(delta, 0.05);
    phase.current += step;
    if (group.current) group.current.rotation.y += step * 0.012;
    if (core.current) core.current.rotation.y -= step * 0.004;
    if (light.current) light.current.intensity = 5.2 + Math.sin(phase.current * 0.16) * 0.1;
  });
  return <>
    <directionalLight ref={light} position={[mobile ? -5 : 5, 1.8, 2]} intensity={5.2} color="#ffe1b8" />
    <group name={SCULPTURE_NAME} ref={group} rotation={[0.06, 0, -0.12]}>
      <group name={CORE_NAME} ref={core} rotation={[0, 0.5, 0]}>
        <mesh><sphereGeometry args={[2.7, 64, 40]} /><meshStandardMaterial map={surface} emissiveMap={surface} emissive="#c1b4a1" emissiveIntensity={0.32} roughness={0.94} metalness={0.04} /></mesh>
      </group>
      <mesh>
        <sphereGeometry args={[2.73, 48, 32]} />
        <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={atmosphere}
          vertexShader={`varying vec3 worldNormal; varying vec3 worldPosition;
            void main() { vec4 positionWorld = modelMatrix * vec4(position, 1.0); worldPosition = positionWorld.xyz; worldNormal = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * positionWorld; }`}
          fragmentShader={`uniform vec3 warm; uniform vec3 cool; uniform float warmSide; varying vec3 worldNormal; varying vec3 worldPosition;
            void main() {
              vec3 normal = normalize(worldNormal); vec3 viewDirection = normalize(cameraPosition - worldPosition);
              float rim = pow(1.0 - max(dot(normal, viewDirection), 0.0), 4.5);
              float sunlight = smoothstep(-0.4, 0.85, normal.x * warmSide);
              gl_FragColor = vec4(mix(cool, warm, sunlight), rim * mix(0.15, 0.72, sunlight));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`} />
      </mesh>
      <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles, 3]} /></bufferGeometry><pointsMaterial color="#d8c0a0" size={0.012} transparent opacity={0.45} sizeAttenuation /></points>
    </group>
  </>;
}

function SceneEvents({ onReady, onError }: Pick<Props, 'onReady' | 'onError'>) {
  const { gl, scene, camera, invalidate } = useThree();
  const ready = useRef(false);
  useFrame(() => {
    if (!ready.current && camera instanceof PerspectiveCamera && camera.view?.enabled) {
      ready.current = true;
      requestAnimationFrame(onReady);
    }
  });
  useEffect(() => installSceneStateProbe(gl, scene, camera, invalidate), [gl, scene, camera, invalidate]);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onError(); };
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', lost);
    invalidate();
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [gl, onError, invalidate]);
  return null;
}

export default function HeroScene(props: Props) {
  return <div className="scene-canvas" aria-hidden="true">
    <Canvas camera={{ position: [0, 0.8, 8], fov: 43, aspect: 1 }} dpr={[1, MathUtils.clamp(typeof window !== 'undefined' && window.innerWidth < 901 ? 1 : window.devicePixelRatio, 1, 1.5)]} frameloop={props.running ? 'always' : 'demand'} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }} fallback={<span>Static planetary view</span>}>
      <ambientLight intensity={0.5} color="#c1c4cc" />
      <directionalLight position={[-3, 4, 4]} intensity={0.55} color="#a0b5c7" />
      <Sculpture running={props.running} />
      <Framing />
      <Controls running={props.running} rotation={props.rotation} reset={props.reset} />
      <SceneEvents onReady={props.onReady} onError={props.onError} />
    </Canvas>
  </div>;
}
