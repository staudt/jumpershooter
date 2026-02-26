import * as planck from 'planck';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { metersToPixels } from '../physics/PhysicsConstants';

let entityIdCounter = 0;

export abstract class Entity {
  public readonly id: number;
  public readonly type: string;
  public body: planck.Body | null = null;
  public active = true;
  public markedForRemoval = false;

  // Previous position for render interpolation
  protected prevPosition: { x: number; y: number } = { x: 0, y: 0 };
  protected prevAngle = 0;

  constructor(type: string) {
    this.id = ++entityIdCounter;
    this.type = type;
  }

  // Initialize physics body - called after entity is created
  abstract init(physicsWorld: PhysicsWorld): void;

  // Update entity state (called at fixed timestep)
  update(_dt: number): void {
    // Store current position as previous for interpolation
    if (this.body) {
      const pos = this.body.getPosition();
      this.prevPosition = {
        x: metersToPixels(pos.x),
        y: metersToPixels(pos.y),
      };
      this.prevAngle = this.body.getAngle();
    }
  }

  // Render entity (called every frame with interpolation)
  abstract render(ctx: CanvasRenderingContext2D, alpha: number): void;

  // Get interpolated position for smooth rendering
  getInterpolatedPosition(alpha: number): { x: number; y: number } {
    if (!this.body) return this.prevPosition;

    const currentPos = this.body.getPosition();
    const currentPixels = {
      x: metersToPixels(currentPos.x),
      y: metersToPixels(currentPos.y),
    };

    // Linear interpolation between previous and current position
    return {
      x: this.prevPosition.x + (currentPixels.x - this.prevPosition.x) * alpha,
      y: this.prevPosition.y + (currentPixels.y - this.prevPosition.y) * alpha,
    };
  }

  // Get interpolated angle for smooth rotation
  getInterpolatedAngle(alpha: number): number {
    if (!this.body) return this.prevAngle;

    const currentAngle = this.body.getAngle();

    // Handle angle wrapping
    let diff = currentAngle - this.prevAngle;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;

    return this.prevAngle + diff * alpha;
  }

  // Get current position in pixels (not interpolated)
  getPosition(): { x: number; y: number } {
    if (!this.body) return { x: 0, y: 0 };

    const pos = this.body.getPosition();
    return {
      x: metersToPixels(pos.x),
      y: metersToPixels(pos.y),
    };
  }

  // Set position in pixels
  setPosition(x: number, y: number, physicsWorld: PhysicsWorld): void {
    if (!this.body) return;

    this.body.setPosition(
      planck.Vec2(
        physicsWorld.pixelsToMeters(x),
        physicsWorld.pixelsToMeters(y)
      )
    );
    this.prevPosition = { x, y };
  }

  // Mark entity for removal (will be cleaned up by EntityManager)
  destroy(): void {
    this.markedForRemoval = true;
    this.active = false;
  }

  // Clean up physics body
  cleanup(physicsWorld: PhysicsWorld): void {
    if (this.body) {
      physicsWorld.destroyBody(this.body);
      this.body = null;
    }
  }
}
