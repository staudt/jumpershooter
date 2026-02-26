import { FIXED_TIMESTEP, MAX_FRAME_TIME } from './Constants';

export type UpdateCallback = (dt: number) => void;
export type RenderCallback = (alpha: number) => void;

export class GameLoop {
  private accumulator = 0;
  private previousTime = 0;
  private running = false;
  private animationFrameId: number | null = null;

  constructor(
    private updateCallback: UpdateCallback,
    private renderCallback: RenderCallback
  ) {}

  start(): void {
    if (this.running) return;

    this.running = true;
    this.previousTime = performance.now() / 1000;
    this.animationFrameId = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private loop = (currentTimeMs: number): void => {
    if (!this.running) return;

    const currentTime = currentTimeMs / 1000;
    let frameTime = currentTime - this.previousTime;
    this.previousTime = currentTime;

    // Prevent spiral of death - cap frame time
    if (frameTime > MAX_FRAME_TIME) {
      frameTime = MAX_FRAME_TIME;
    }

    this.accumulator += frameTime;

    // Fixed timestep updates for deterministic physics
    while (this.accumulator >= FIXED_TIMESTEP) {
      this.updateCallback(FIXED_TIMESTEP);
      this.accumulator -= FIXED_TIMESTEP;
    }

    // Interpolation factor for smooth rendering between physics steps
    const alpha = this.accumulator / FIXED_TIMESTEP;
    this.renderCallback(alpha);

    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  isRunning(): boolean {
    return this.running;
  }
}
