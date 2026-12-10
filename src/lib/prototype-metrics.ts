// Local, numeric, read-only instrumentation. No analytics or application data.
export class FrameMetrics {
  private readonly samples = new Float32Array(120);
  private count = 0;
  record(milliseconds: number) {
    if (Number.isFinite(milliseconds) && milliseconds > 0) this.samples[this.count++ % this.samples.length] = milliseconds;
  }
  snapshot() {
    const values = Array.from(this.samples.subarray(0, Math.min(this.count, this.samples.length))).sort((a, b) => a - b);
    return Object.freeze({ framesObserved: this.count, windowSize: values.length,
      meanFrameMs: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
      p95FrameMs: values.length ? values[Math.ceil(values.length * 0.95) - 1]! : 0 });
  }
}
