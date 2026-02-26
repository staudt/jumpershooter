import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Projectile } from '../entities/Projectile';

export interface WeaponStats {
  name: string;
  fireRate: number; // Shots per second
  projectileSpeed: number; // m/s
  damage: number;
  explosionRadius: number; // pixels
  explosionForce: number;
}

export abstract class Weapon {
  protected stats: WeaponStats;
  protected cooldown = 0;

  constructor(stats: WeaponStats) {
    this.stats = stats;
  }

  update(dt: number): void {
    if (this.cooldown > 0) {
      this.cooldown -= dt;
    }
  }

  canFire(): boolean {
    return this.cooldown <= 0;
  }

  getCooldownProgress(): number {
    if (this.cooldown <= 0) return 1;
    const maxCooldown = 1 / this.stats.fireRate;
    return 1 - (this.cooldown / maxCooldown);
  }

  abstract fire(
    origin: { x: number; y: number },
    angle: number,
    physicsWorld: PhysicsWorld
  ): Projectile | null;

  getStats(): WeaponStats {
    return this.stats;
  }

  getName(): string {
    return this.stats.name;
  }
}
