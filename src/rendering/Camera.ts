export class Camera {
  // Position (top-left corner of viewport in world coordinates)
  private x = 0;
  private y = 0;

  // Target for smooth following
  private targetX = 0;
  private targetY = 0;

  // Viewport size
  private width: number;
  private height: number;

  // World bounds (for clamping)
  private worldWidth = Infinity;
  private worldHeight = Infinity;

  // Zoom
  private zoom = 1;

  // Smooth follow
  private followLerp = 0.1;

  // Screen shake
  private shakeIntensity = 0;
  private shakeDuration = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  // Set the target to follow (usually player position)
  follow(targetX: number, targetY: number): void {
    // Center the camera on the target
    this.targetX = targetX - this.width / 2;
    this.targetY = targetY - this.height / 2;
  }

  update(dt: number): void {
    // Smooth interpolation toward target
    this.x += (this.targetX - this.x) * this.followLerp;
    this.y += (this.targetY - this.y) * this.followLerp;

    // Clamp to world bounds
    this.x = Math.max(0, Math.min(this.worldWidth - this.width, this.x));
    this.y = Math.max(0, Math.min(this.worldHeight - this.height, this.y));

    // Update screen shake
    if (this.shakeDuration > 0) {
      this.shakeDuration -= dt;
      this.shakeOffsetX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeOffsetY = (Math.random() - 0.5) * this.shakeIntensity * 2;

      // Decay intensity over time
      this.shakeIntensity *= 0.95;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeIntensity = 0;
    }
  }

  // Apply camera transform to canvas context
  apply(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(
      -this.x + this.shakeOffsetX,
      -this.y + this.shakeOffsetY
    );
    ctx.scale(this.zoom, this.zoom);
  }

  // Restore canvas context after rendering
  restore(ctx: CanvasRenderingContext2D): void {
    ctx.restore();
  }

  // Trigger screen shake effect
  shake(intensity: number, duration: number): void {
    // Only override if this shake is stronger
    if (intensity > this.shakeIntensity) {
      this.shakeIntensity = intensity;
    }
    if (duration > this.shakeDuration) {
      this.shakeDuration = duration;
    }
  }

  // Convert screen coordinates to world coordinates
  screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    return {
      x: (screenX / this.zoom) + this.x,
      y: (screenY / this.zoom) + this.y,
    };
  }

  // Convert world coordinates to screen coordinates
  worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    return {
      x: (worldX - this.x) * this.zoom,
      y: (worldY - this.y) * this.zoom,
    };
  }

  // Update viewport size (call on window resize)
  setViewportSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  // Set world bounds for camera clamping
  setWorldBounds(width: number, height: number): void {
    this.worldWidth = width;
    this.worldHeight = height;
  }

  // Immediately center on position (no smoothing)
  centerOn(x: number, y: number): void {
    this.x = x - this.width / 2;
    this.y = y - this.height / 2;
    this.targetX = this.x;
    this.targetY = this.y;

    // Clamp to world bounds
    this.x = Math.max(0, Math.min(this.worldWidth - this.width, this.x));
    this.y = Math.max(0, Math.min(this.worldHeight - this.height, this.y));
  }

  setFollowLerp(lerp: number): void {
    this.followLerp = Math.max(0.01, Math.min(1, lerp));
  }

  setZoom(zoom: number): void {
    this.zoom = Math.max(0.1, Math.min(3, zoom));
  }

  getZoom(): number {
    return this.zoom;
  }

  getPosition(): { x: number; y: number } {
    return { x: this.x, y: this.y };
  }

  getViewport(): { x: number; y: number; width: number; height: number } {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }

  // Check if a point is visible on screen
  isVisible(x: number, y: number, margin = 0): boolean {
    return (
      x >= this.x - margin &&
      x <= this.x + this.width + margin &&
      y >= this.y - margin &&
      y <= this.y + this.height + margin
    );
  }

  // Check if a rectangle is visible on screen
  isRectVisible(
    x: number,
    y: number,
    width: number,
    height: number,
    margin = 0
  ): boolean {
    return (
      x + width >= this.x - margin &&
      x <= this.x + this.width + margin &&
      y + height >= this.y - margin &&
      y <= this.y + this.height + margin
    );
  }
}
