import * as planck from 'planck';
import { PHYSICS, pixelsToMeters, metersToPixels } from './PhysicsConstants';
import { CollisionHandler } from './CollisionHandler';

export interface BodyUserData {
  type: string;
  entity?: unknown;
  isSensor?: boolean;
  sensorType?: string;
}

export class PhysicsWorld {
  private world: planck.World;
  private collisionHandler: CollisionHandler;
  private bodiesToDestroy: planck.Body[] = [];

  constructor() {
    this.world = planck.World({
      gravity: planck.Vec2(PHYSICS.GRAVITY_X, PHYSICS.GRAVITY_Y),
    });

    this.collisionHandler = new CollisionHandler();

    // Set up contact listeners
    this.world.on('begin-contact', (contact) => {
      this.collisionHandler.beginContact(contact);
    });

    this.world.on('end-contact', (contact) => {
      this.collisionHandler.endContact(contact);
    });
  }

  step(dt: number): void {
    this.world.step(dt, PHYSICS.VELOCITY_ITERATIONS, PHYSICS.POSITION_ITERATIONS);

    // Clean up bodies marked for destruction
    for (const body of this.bodiesToDestroy) {
      this.world.destroyBody(body);
    }
    this.bodiesToDestroy = [];
  }

  getCollisionHandler(): CollisionHandler {
    return this.collisionHandler;
  }

  createStaticBody(x: number, y: number, userData?: BodyUserData): planck.Body {
    return this.world.createBody({
      type: 'static',
      position: planck.Vec2(pixelsToMeters(x), pixelsToMeters(y)),
      userData: userData,
    });
  }

  createDynamicBody(x: number, y: number, userData?: BodyUserData): planck.Body {
    return this.world.createBody({
      type: 'dynamic',
      position: planck.Vec2(pixelsToMeters(x), pixelsToMeters(y)),
      userData: userData,
    });
  }

  createKinematicBody(x: number, y: number, userData?: BodyUserData): planck.Body {
    return this.world.createBody({
      type: 'kinematic',
      position: planck.Vec2(pixelsToMeters(x), pixelsToMeters(y)),
      userData: userData,
    });
  }

  // Shape helpers
  createBoxShape(widthPixels: number, heightPixels: number): planck.Box {
    return planck.Box(
      pixelsToMeters(widthPixels / 2),
      pixelsToMeters(heightPixels / 2)
    );
  }

  createCircleShape(radiusPixels: number): planck.Circle {
    return planck.Circle(pixelsToMeters(radiusPixels));
  }

  // Rope joint for hanging platforms
  createRopeJoint(
    bodyA: planck.Body,
    bodyB: planck.Body,
    anchorAPixels: { x: number; y: number },
    anchorBPixels: { x: number; y: number },
    maxLengthPixels: number
  ): planck.Joint {
    const joint = this.world.createJoint(
      planck.RopeJoint({
        bodyA,
        bodyB,
        localAnchorA: planck.Vec2(
          pixelsToMeters(anchorAPixels.x),
          pixelsToMeters(anchorAPixels.y)
        ),
        localAnchorB: planck.Vec2(
          pixelsToMeters(anchorBPixels.x),
          pixelsToMeters(anchorBPixels.y)
        ),
        maxLength: pixelsToMeters(maxLengthPixels),
      })
    );
    return joint!;
  }

  // Distance joint for rope-like behavior with springiness
  createDistanceJoint(
    bodyA: planck.Body,
    bodyB: planck.Body,
    anchorAWorld: planck.Vec2,
    anchorBWorld: planck.Vec2,
    options?: { frequencyHz?: number; dampingRatio?: number }
  ): planck.Joint {
    const joint = this.world.createJoint(
      planck.DistanceJoint({
        bodyA,
        bodyB,
        localAnchorA: bodyA.getLocalPoint(anchorAWorld),
        localAnchorB: bodyB.getLocalPoint(anchorBWorld),
        length: planck.Vec2.distance(anchorAWorld, anchorBWorld),
        frequencyHz: options?.frequencyHz ?? 0,
        dampingRatio: options?.dampingRatio ?? 0,
      })
    );
    return joint!;
  }

  // Apply explosion impulse to all dynamic bodies within radius
  applyExplosionImpulse(
    centerPixels: { x: number; y: number },
    radiusPixels: number,
    force: number
  ): void {
    const centerMeters = planck.Vec2(
      pixelsToMeters(centerPixels.x),
      pixelsToMeters(centerPixels.y)
    );
    const radiusMeters = pixelsToMeters(radiusPixels);

    for (let body = this.world.getBodyList(); body; body = body.getNext()) {
      if (body.getType() !== 'dynamic') continue;

      const bodyPos = body.getPosition();
      const diff = planck.Vec2.sub(bodyPos, centerMeters);
      const distance = diff.length();

      if (distance < radiusMeters && distance > 0.01) {
        // Calculate falloff based on distance
        const strength = (1 - distance / radiusMeters) * force;
        const impulse = diff.clone();
        impulse.normalize();
        impulse.mul(strength);

        body.applyLinearImpulse(impulse, bodyPos, true);
      }
    }
  }

  // Query bodies in an area
  queryAABB(
    minPixels: { x: number; y: number },
    maxPixels: { x: number; y: number },
    callback: (fixture: planck.Fixture) => boolean
  ): void {
    const aabb = new planck.AABB(
      planck.Vec2(pixelsToMeters(minPixels.x), pixelsToMeters(minPixels.y)),
      planck.Vec2(pixelsToMeters(maxPixels.x), pixelsToMeters(maxPixels.y))
    );
    this.world.queryAABB(aabb, callback);
  }

  // Schedule body for destruction (safe to call during physics step)
  destroyBody(body: planck.Body): void {
    this.bodiesToDestroy.push(body);
  }

  // Flush the destroy queue immediately (only call outside physics step)
  flushDestroyQueue(): void {
    for (const body of this.bodiesToDestroy) {
      this.world.destroyBody(body);
    }
    this.bodiesToDestroy = [];
  }

  // Immediate destruction (only call outside physics step)
  destroyBodyImmediate(body: planck.Body): void {
    this.world.destroyBody(body);
  }

  destroyJoint(joint: planck.Joint): void {
    this.world.destroyJoint(joint);
  }

  getWorld(): planck.World {
    return this.world;
  }

  // Debug: iterate all bodies
  forEachBody(callback: (body: planck.Body) => void): void {
    for (let body = this.world.getBodyList(); body; body = body.getNext()) {
      callback(body);
    }
  }

  // Utility conversions
  pixelsToMeters(pixels: number): number {
    return pixelsToMeters(pixels);
  }

  metersToPixels(meters: number): number {
    return metersToPixels(meters);
  }

  // Get body position in pixels
  getBodyPositionPixels(body: planck.Body): { x: number; y: number } {
    const pos = body.getPosition();
    return {
      x: metersToPixels(pos.x),
      y: metersToPixels(pos.y),
    };
  }
}
