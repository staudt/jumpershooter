import * as planck from 'planck';
import { Entity } from './Entity';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PHYSICS, pixelsToMeters } from '../physics/PhysicsConstants';

export type PlatformType = 'static' | 'dynamic' | 'rope';

export interface PlatformConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  type: PlatformType;
  color?: string;
  friction?: number;
  restitution?: number;
  density?: number;
  // Rope-specific
  ropeAnchor?: { x: number; y: number };
  ropeLength?: number;
}

export class Platform extends Entity {
  private config: PlatformConfig;
  private ropeJoint: planck.Joint | null = null;
  private anchorBody: planck.Body | null = null;

  constructor(config: PlatformConfig) {
    super('platform');
    this.config = {
      color: '#666666',
      friction: PHYSICS.PLATFORM_FRICTION,
      restitution: PHYSICS.DEFAULT_RESTITUTION,
      density: PHYSICS.PLATFORM_DENSITY,
      ...config,
    };
  }

  init(physicsWorld: PhysicsWorld): void {
    const { x, y, width, height, type } = this.config;

    // Create body based on type
    switch (type) {
      case 'static':
        this.body = physicsWorld.createStaticBody(x, y, {
          type: 'platform',
          entity: this,
        });
        break;

      case 'dynamic':
      case 'rope':
        this.body = physicsWorld.createDynamicBody(x, y, {
          type: 'platform',
          entity: this,
        });
        break;
    }

    if (!this.body) return;

    // Create box fixture
    this.body.createFixture({
      shape: physicsWorld.createBoxShape(width, height),
      density: type === 'static' ? 0 : this.config.density!,
      friction: this.config.friction!,
      restitution: this.config.restitution!,
      filterCategoryBits: PHYSICS.CATEGORY.PLATFORM,
    });

    // Create rope joint if rope type
    if (type === 'rope' && this.config.ropeAnchor && this.config.ropeLength) {
      this.createRopeJoint(physicsWorld);
    }

    // Store initial position for interpolation
    this.prevPosition = { x, y };
    this.prevAngle = 0;
  }

  private createRopeJoint(physicsWorld: PhysicsWorld): void {
    if (!this.body || !this.config.ropeAnchor || !this.config.ropeLength) return;

    // Create anchor body (static point where rope attaches)
    this.anchorBody = physicsWorld.createStaticBody(
      this.config.ropeAnchor.x,
      this.config.ropeAnchor.y,
      { type: 'ropeAnchor', entity: null }
    );

    // Create distance joint (acts like a rope with fixed length)
    const anchorPos = planck.Vec2(
      pixelsToMeters(this.config.ropeAnchor.x),
      pixelsToMeters(this.config.ropeAnchor.y)
    );

    // In canvas coords, top of platform is at y - height/2 (smaller Y = higher)
    const platformTop = planck.Vec2(
      pixelsToMeters(this.config.x),
      pixelsToMeters(this.config.y - this.config.height / 2)
    );

    this.ropeJoint = physicsWorld.createDistanceJoint(
      this.anchorBody,
      this.body,
      anchorPos,
      platformTop,
      { frequencyHz: 2, dampingRatio: 0.3 } // Slight springiness
    );
  }

  update(dt: number): void {
    super.update(dt);
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    const pos = this.getInterpolatedPosition(alpha);
    const angle = this.getInterpolatedAngle(alpha);
    const { width, height, color } = this.config;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // Draw platform body
    ctx.fillStyle = color!;
    ctx.fillRect(-width / 2, -height / 2, width, height);

    // Draw border
    ctx.strokeStyle = this.darkenColor(color!, 0.3);
    ctx.lineWidth = 2;
    ctx.strokeRect(-width / 2, -height / 2, width, height);

    ctx.restore();

    // Draw rope if applicable
    if (this.config.type === 'rope' && this.config.ropeAnchor) {
      this.renderRope(ctx, pos, angle);
    }
  }

  private renderRope(
    ctx: CanvasRenderingContext2D,
    platformPos: { x: number; y: number },
    angle: number
  ): void {
    const anchor = this.config.ropeAnchor!;
    const { height } = this.config;

    // Calculate attachment point on platform (top center, rotated)
    const attachX = platformPos.x - Math.sin(angle) * (height / 2);
    const attachY = platformPos.y - Math.cos(angle) * (height / 2);

    // Draw rope
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(attachX, attachY);
    ctx.strokeStyle = '#8b4513';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw anchor point
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#5a3510';
    ctx.fill();
  }

  private darkenColor(color: string, amount: number): string {
    // Simple color darkening for hex colors
    if (!color.startsWith('#')) return color;

    const hex = color.slice(1);
    const r = Math.max(0, parseInt(hex.slice(0, 2), 16) * (1 - amount));
    const g = Math.max(0, parseInt(hex.slice(2, 4), 16) * (1 - amount));
    const b = Math.max(0, parseInt(hex.slice(4, 6), 16) * (1 - amount));

    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }

  cleanup(physicsWorld: PhysicsWorld): void {
    if (this.ropeJoint) {
      physicsWorld.destroyJoint(this.ropeJoint);
      this.ropeJoint = null;
    }
    if (this.anchorBody) {
      physicsWorld.destroyBodyImmediate(this.anchorBody);
      this.anchorBody = null;
    }
    super.cleanup(physicsWorld);
  }

  getConfig(): PlatformConfig {
    return this.config;
  }

  getWidth(): number {
    return this.config.width;
  }

  getHeight(): number {
    return this.config.height;
  }

  getPlatformType(): PlatformType {
    return this.config.type;
  }
}
