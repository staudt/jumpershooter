import * as planck from 'planck';
import { Entity } from './Entity';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PHYSICS } from '../physics/PhysicsConstants';

export interface ProjectileConfig {
  x: number;
  y: number;
  velocityX: number; // m/s
  velocityY: number; // m/s
  damage: number;
  explosionRadius: number; // pixels
  explosionForce: number;
  radius?: number; // pixels, default 5
  color?: string;
  trailColor?: string;
}

export class Projectile extends Entity {
  private config: ProjectileConfig;
  private radius: number;
  private lifetime = 5; // Seconds before auto-destroy
  private hasExploded = false;

  // Trail effect
  private trailPositions: { x: number; y: number }[] = [];
  private readonly maxTrailLength = 8;

  constructor(config: ProjectileConfig) {
    super('projectile');
    this.config = {
      radius: 5,
      color: '#ff6600',
      trailColor: 'rgba(255, 100, 0, 0.5)',
      ...config,
    };
    this.radius = this.config.radius!;
  }

  init(physicsWorld: PhysicsWorld): void {
    this.body = physicsWorld.createDynamicBody(this.config.x, this.config.y, {
      type: 'projectile',
      entity: this,
    });

    // Small circle shape
    this.body.createFixture({
      shape: physicsWorld.createCircleShape(this.radius),
      density: 0.5,
      friction: 0.1,
      restitution: 0.3,
      filterCategoryBits: PHYSICS.CATEGORY.PROJECTILE,
      // Only collide with platforms — not the player. This lets projectiles spawn
      // at player center without immediately self-colliding. Knockback is still
      // applied via the explosion impulse which affects all dynamic bodies.
      filterMaskBits: PHYSICS.CATEGORY.PLATFORM,
    });

    // Set initial velocity
    this.body.setLinearVelocity(
      planck.Vec2(this.config.velocityX, this.config.velocityY)
    );

    // Enable bullet mode for fast-moving projectile (better collision detection)
    this.body.setBullet(true);

    // Initialize position tracking
    this.prevPosition = { x: this.config.x, y: this.config.y };

    // Initialize trail
    this.trailPositions.push({ x: this.config.x, y: this.config.y });
  }

  update(dt: number): void {
    super.update(dt);

    // Update trail
    const pos = this.getPosition();
    this.trailPositions.unshift({ x: pos.x, y: pos.y });
    if (this.trailPositions.length > this.maxTrailLength) {
      this.trailPositions.pop();
    }

    // Lifetime countdown
    this.lifetime -= dt;
    if (this.lifetime <= 0 && !this.hasExploded) {
      this.explode();
    }
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    const pos = this.getInterpolatedPosition(alpha);

    // Draw trail
    if (this.trailPositions.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.trailPositions[0].x, this.trailPositions[0].y);

      for (let i = 1; i < this.trailPositions.length; i++) {
        ctx.lineTo(this.trailPositions[i].x, this.trailPositions[i].y);
      }

      ctx.strokeStyle = this.config.trailColor!;
      ctx.lineWidth = this.radius * 1.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    // Draw projectile
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.config.color!;
    ctx.fill();

    // Inner glow
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, this.radius * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcc00';
    ctx.fill();
  }

  // Called when projectile hits something
  onCollision(): void {
    if (!this.hasExploded) {
      this.explode();
    }
  }

  private explode(): void {
    this.hasExploded = true;
    this.destroy();
  }

  // Getters for explosion creation
  getExplosionRadius(): number {
    return this.config.explosionRadius;
  }

  getExplosionForce(): number {
    return this.config.explosionForce;
  }

  getDamage(): number {
    return this.config.damage;
  }

  hasAlreadyExploded(): boolean {
    return this.hasExploded;
  }
}
