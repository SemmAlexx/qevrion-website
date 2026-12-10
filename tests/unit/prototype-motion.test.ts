import { describe, expect, it } from 'vitest';
import { journeyFrame, motionProfile } from '../../src/lib/prototype-motion';
import { FrameMetrics } from '../../src/lib/prototype-metrics';

describe('adaptive cinematic sequence', () => {
  it('caps render density without changing choreography or disabling motion', () => {
    expect(motionProfile(390, 3).dpr).toBe(1);
    expect(motionProfile(1440, 3).dpr).toBe(1.5);
    expect(motionProfile(1440, 2, true).dpr).toBe(1);
    expect(motionProfile(1440, 2, false, 2).dpr).toBe(1);
    expect(journeyFrame(0.7, motionProfile(1440))).toEqual(journeyFrame(0.7, motionProfile(1440, 2, true)));
  });
  it('starts at the shared poster camera, with distinct mobile and desktop journeys', () => {
    for (const width of [320, 375, 390, 430, 1440]) {
      const profile = motionProfile(width);
      expect(journeyFrame(0, profile).camera).toEqual([0, 0.8, 8]);
      expect(journeyFrame(0, profile).posterScale).toBe(1);
      expect(journeyFrame(1, profile).chapter).toBe(3);
      expect(journeyFrame(1, profile).plateY).toBe(0);
      expect(journeyFrame(1, profile).plateRotation).toBeCloseTo(0, 8);
    }
    expect(journeyFrame(1, motionProfile(390)).camera).not.toEqual(journeyFrame(1, motionProfile(1440)).camera);
  });
  it('uses the compact composition in short landscape viewports', () => {
    expect(motionProfile(956, 3, false, 8, 440).mobile).toBe(true);
    expect(motionProfile(1440, 2, false, 8, 500).mobile).toBe(true);
    expect(motionProfile(1024, 2, false, 8, 768).mobile).toBe(false);
  });
  it.each([320, 440, 1440])('never zooms past the initial camera or upscales the poster at %spx', width => {
    const profile = motionProfile(width);
    for (let i = -10; i <= 110; i++) {
      const frame = journeyFrame(i / 100, profile);
      expect(frame.camera[2]).toBeGreaterThanOrEqual(8);
      expect(frame.posterScale).toBeGreaterThan(0);
      expect(frame.posterScale).toBeLessThanOrEqual(1);
    }
  });
  it.each([-Infinity, NaN, Infinity, -1, 2])('bounds invalid or out-of-range progress %s', progress => {
    const result = journeyFrame(progress, motionProfile(390));
    expect(result.progress).toBeGreaterThanOrEqual(0);
    expect(result.progress).toBeLessThanOrEqual(1);
    expect(result.camera.every(Number.isFinite)).toBe(true);
  });
  it.each([390, 1440])('keeps camera and framing continuous and retreat monotonic at %spx', width => {
    const profile = motionProfile(width);
    let previous = journeyFrame(0, profile);
    for (let index = 1; index <= 1000; index++) {
      const next = journeyFrame(index / 1000, profile);
      expect(Math.max(...next.camera.map((value, axis) => Math.abs(value - previous.camera[axis]!)))).toBeLessThan(0.02);
      expect(next.camera[2]).toBeGreaterThanOrEqual(previous.camera[2]);
      expect(next.posterScale).toBeLessThanOrEqual(previous.posterScale);
      previous = next;
    }
  });
});

describe('read-only frame cadence evidence', () => {
  it('retains long frames and reports a bounded rolling window', () => {
    const metrics = new FrameMetrics();
    for (let i = 0; i < 125; i++) metrics.record(16);
    for (let i = 0; i < 7; i++) metrics.record(500);
    metrics.record(NaN); metrics.record(0);
    const snapshot = metrics.snapshot();
    expect(snapshot.framesObserved).toBe(132);
    expect(snapshot.windowSize).toBe(120);
    expect(snapshot.p95FrameMs).toBe(500);
    expect(snapshot.meanFrameMs).toBeGreaterThan(16);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(new FrameMetrics().snapshot().meanFrameMs).toBe(0);
  });
});
