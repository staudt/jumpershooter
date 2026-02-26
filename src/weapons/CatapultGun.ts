import { Weapon, WeaponStats } from './Weapon';
import { Projectile } from '../entities/Projectile';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import {
  CATAPULT_FIRE_RATE,
  CATAPULT_PROJECTILE_SPEED,
  CATAPULT_EXPLOSION_RADIUS,
  CATAPULT_EXPLOSION_FORCE,
} from '../core/Constants';

const CATAPULT_STATS: WeaponStats = {
  name: 'Catapult Gun',
  fireRate: CATAPULT_FIRE_RATE,
  projectileSpeed: CATAPULT_PROJECTILE_SPEED,
  damage: 25,
  explosionRadius: CATAPULT_EXPLOSION_RADIUS,
  explosionForce: CATAPULT_EXPLOSION_FORCE,
};

export class CatapultGun extends Weapon {
  constructor() {
    super(CATAPULT_STATS);
  }

  fire(
    origin: { x: number; y: number },
    angle: number,
    _physicsWorld: PhysicsWorld
  ): Projectile | null {
    if (!this.canFire()) {
      return null;
    }

    // Set cooldown
    this.cooldown = 1 / this.stats.fireRate;

    // Calculate initial velocity
    // The projectile follows an arc due to gravity
    const velocityX = Math.cos(angle) * this.stats.projectileSpeed;
    const velocityY = Math.sin(angle) * this.stats.projectileSpeed;

    // Origin is player center — no forward offset needed.
    // Projectile travels outward and explodes on platform contact.
    const spawnX = origin.x;
    const spawnY = origin.y;

    // Create projectile
    const projectile = new Projectile({
      x: spawnX,
      y: spawnY,
      velocityX,
      velocityY,
      damage: this.stats.damage,
      explosionRadius: this.stats.explosionRadius,
      explosionForce: this.stats.explosionForce,
      radius: 6,
      color: '#ff6600',
      trailColor: 'rgba(255, 100, 0, 0.4)',
    });

    return projectile;
  }
}
