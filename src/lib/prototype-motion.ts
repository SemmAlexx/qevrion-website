export const PROTOTYPE_FRAME = 'qevrion:prototype-frame';
export const PROTOTYPE_MOTION = 'qevrion:prototype-motion';
export type Vector = readonly [number, number, number];
export interface MotionProfile {
  mobile: boolean;
  constrained: boolean;
  dpr: number;
  scrub: number;
  revealSeconds: number;
}

export function motionProfile(width: number, dpr = 1, saveData = false, cores = 8, height = Infinity): MotionProfile {
  const mobile = !Number.isFinite(width) || width <= 900 || height <= 600;
  const constrained = saveData || cores <= 4;
  return { mobile, constrained, dpr: mobile || constrained ? 1 : Math.min(1.5, Math.max(1, Number.isFinite(dpr) ? dpr : 1)),
    scrub: mobile ? 0.18 : 0.45, revealSeconds: mobile ? 0.38 : 0.65 };
}

export const bounded = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const blend = (a: number, b: number, progress: number) => a + (b - a) * progress;

export function journeyFrame(value: number, profile: MotionProfile) {
  const progress = bounded(value);
  const segment = Math.min(2, Math.floor(progress * 3));
  const local = progress === 1 ? 1 : progress * 3 - segment;
  const smooth = local * local * (3 - 2 * local);
  const cameras: readonly Vector[] = profile.mobile
    ? [[0, 0.8, 8], [0.45, 1, 8.6], [0.9, 0.6, 10.1], [1.2, 0.3, 11.2]]
    : [[0, 0.8, 8], [0.9, 1.3, 8.8], [1.6, 0.7, 10.9], [2, 0.2, 12.4]];
  const from = cameras[segment]!; const to = cameras[segment + 1]!;
  const camera: Vector = [blend(from[0], to[0], smooth), blend(from[1], to[1], smooth), blend(from[2], to[2], smooth)];
  return { progress, camera, chapter: Math.min(3, Math.floor(progress * 4)),
    offset: progress * (profile.mobile ? 0.05 : 0.1),
    posterScale: 8 / camera[2],
    plateY: (1 - progress) * (profile.mobile ? 12 : 36),
    plateRotation: profile.mobile ? 0 : (1 - progress) * -9,
    light: 0.25 + progress * 0.4 };
}
export type JourneyFrame = ReturnType<typeof journeyFrame>;
