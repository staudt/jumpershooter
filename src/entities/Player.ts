import * as planck from 'planck';
import { Entity } from './Entity';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PHYSICS, pixelsToMeters, metersToPixels } from '../physics/PhysicsConstants';
import { InputState } from '../input/InputManager';
import {
  PLAYER_RADIUS,
  PLAYER_MOVE_SPEED,
  PLAYER_JUMP_IMPULSE,
  PLAYER_DOUBLE_JUMP_IMPULSE,
  PLAYER_WALL_JUMP_IMPULSE_X,
  PLAYER_WALL_JUMP_IMPULSE_Y,
  WALL_JUMP_COOLDOWN,
  WALL_JUMP_COYOTE_TIME,
  WALL_SLIDE_GRAVITY_SCALE,
} from '../core/Constants';

export class Player extends Entity {
  private readonly radius = PLAYER_RADIUS;

  // Ground/wall detection
  private grounded = false;
  private groundContactCount = 0;
  private wallContact: 'left' | 'right' | null = null;
  private leftWallContactCount = 0;
  private rightWallContactCount = 0;

  // Moving platform tracking
  private standingOnBodies: Set<planck.Body> = new Set();

  // Wall jump state
  private canWallJump = true;
  private wallJumpCooldown = 0;
  private wallCoyoteTime = 0;
  private lastWallSide: 'left' | 'right' | null = null;

  // Double jump
  private airJumpsRemaining = 0;

  // Cached input for platform velocity transfer
  private lastMoveInput = 0;

  // Aiming
  private aimAngle = 0;
  private aimWorldX = 0;
  private aimWorldY = 0;

  // Visuals
  private readonly color = '#4488ff';
  private readonly strokeColor = '#2266dd';

  constructor() {
    super('player');
  }

  init(physicsWorld: PhysicsWorld): void {
    this.body = physicsWorld.createDynamicBody(0, 0, {
      type: 'player',
      entity: this,
    });

    // Slightly lower friction + small restitution so explosions feel physical
    this.body.createFixture({
      shape: physicsWorld.createCircleShape(this.radius),
      density: 1.0,
      friction: 0.2,
      restitution: 0.15,
      filterCategoryBits: PHYSICS.CATEGORY.PLAYER,
    });

    this.body.setFixedRotation(true);

    // Foot sensor
    const footSensorHeight = 5;
    const footSensorWidth = this.radius * 0.8;
    this.body.createFixture({
      shape: planck.Box(
        pixelsToMeters(footSensorWidth),
        pixelsToMeters(footSensorHeight),
        planck.Vec2(0, pixelsToMeters(this.radius + footSensorHeight / 2)),
        0
      ),
      isSensor: true,
      filterCategoryBits: PHYSICS.CATEGORY.SENSOR,
      userData: { sensorType: 'foot' },
    });

    // Side wall sensors
    const sideSensorWidth = 5;
    const sideSensorHeight = this.radius * 1.5;

    this.body.createFixture({
      shape: planck.Box(
        pixelsToMeters(sideSensorWidth),
        pixelsToMeters(sideSensorHeight),
        planck.Vec2(-pixelsToMeters(this.radius + sideSensorWidth / 2), 0),
        0
      ),
      isSensor: true,
      filterCategoryBits: PHYSICS.CATEGORY.SENSOR,
      userData: { sensorType: 'wallLeft' },
    });

    this.body.createFixture({
      shape: planck.Box(
        pixelsToMeters(sideSensorWidth),
        pixelsToMeters(sideSensorHeight),
        planck.Vec2(pixelsToMeters(this.radius + sideSensorWidth / 2), 0),
        0
      ),
      isSensor: true,
      filterCategoryBits: PHYSICS.CATEGORY.SENSOR,
      userData: { sensorType: 'wallRight' },
    });

    this.prevPosition = { x: 0, y: 0 };
  }

  handleInput(input: InputState, _physicsWorld: PhysicsWorld): Projectile | null {
    if (!this.body) return null;

    const vel = this.body.getLinearVelocity();
    this.lastMoveInput = input.moveX;

    // --- Horizontal Movement ---
    // Air control: only applies when player is actively pressing a direction.
    // No braking when airborne with no input → explosions carry the player fully.
    // When pressing into a wall, suppress horizontal input entirely so friction
    // doesn't convert the impulse into vertical braking (wall hover bug).
    const pressingIntoWall =
      (this.wallContact === 'left'  && input.moveX < -0.1) ||
      (this.wallContact === 'right' && input.moveX >  0.1);

    const targetVelX = input.moveX * PLAYER_MOVE_SPEED;
    const velChange = targetVelX - vel.x;
    let moveForceMult: number;
    if (pressingIntoWall) {
      moveForceMult = 0; // Don't push into wall — prevents friction-based vertical braking
    } else if (this.grounded) {
      moveForceMult = 1.0;
    } else if (input.moveX !== 0) {
      moveForceMult = 0.35; // Can steer in air but not override physics knockback
    } else {
      moveForceMult = 0.02; // Minimal natural drag; preserves explosion momentum
    }
    const impulse = this.body.getMass() * velChange * moveForceMult;
    this.body.applyLinearImpulse(
      planck.Vec2(impulse, 0),
      this.body.getWorldCenter(),
      true
    );

    // --- Jumping ---
    if (input.jumpPressed) {
      // Wall jump: allow if touching wall OR within coyote window after leaving wall
      const hasWallJump =
        (this.wallContact !== null || this.wallCoyoteTime > 0) && this.canWallJump;
      const effectiveWallSide = this.wallContact ?? this.lastWallSide;

      if (this.grounded) {
        // Ground jump
        this.body.setLinearVelocity(planck.Vec2(vel.x, PLAYER_JUMP_IMPULSE));
      } else if (hasWallJump && effectiveWallSide) {
        // Wall jump — kick away from the wall
        const wallJumpX = effectiveWallSide === 'left'
          ? PLAYER_WALL_JUMP_IMPULSE_X
          : -PLAYER_WALL_JUMP_IMPULSE_X;
        this.body.setLinearVelocity(planck.Vec2(wallJumpX, PLAYER_WALL_JUMP_IMPULSE_Y));
        this.airJumpsRemaining = 1; // Wall jump refreshes double jump
        this.canWallJump = false;
        this.wallJumpCooldown = WALL_JUMP_COOLDOWN;
        this.wallCoyoteTime = 0; // Consume coyote window
      } else if (this.airJumpsRemaining > 0) {
        // Double jump (slightly less powerful)
        this.body.setLinearVelocity(planck.Vec2(vel.x, PLAYER_DOUBLE_JUMP_IMPULSE));
        this.airJumpsRemaining--;
      }
    }

    // --- Aiming ---
    const pos = this.getPosition();
    this.aimWorldX = input.aimX;
    this.aimWorldY = input.aimY;
    this.aimAngle = Math.atan2(input.aimY - pos.y, input.aimX - pos.x);

    return null;
  }

  update(dt: number): void {
    super.update(dt);

    // Wall jump cooldown
    if (this.wallJumpCooldown > 0) {
      this.wallJumpCooldown -= dt;
      if (this.wallJumpCooldown <= 0) {
        this.canWallJump = true;
      }
    }

    // Update wall contact state
    if (this.leftWallContactCount > 0) {
      this.wallContact = 'left';
      this.lastWallSide = 'left';
      this.wallCoyoteTime = WALL_JUMP_COYOTE_TIME; // keep refreshed while touching
    } else if (this.rightWallContactCount > 0) {
      this.wallContact = 'right';
      this.lastWallSide = 'right';
      this.wallCoyoteTime = WALL_JUMP_COYOTE_TIME;
    } else {
      this.wallContact = null;
      if (this.wallCoyoteTime > 0) {
        this.wallCoyoteTime -= dt;
      }
    }

    // Reset abilities when grounded
    if (this.grounded) {
      this.canWallJump = true;
      this.airJumpsRemaining = 1;
    }

    if (!this.body) return;

    const vel = this.body.getLinearVelocity();

    // Wall sliding: partially counteract gravity so player falls slowly along wall.
    // Only applies when NOT pushing into the wall — pressing into it means full
    // gravity, so the player slides down freely and can't hover against surfaces.
    if (this.wallContact && !this.grounded && vel.y > 0) {
      const pushingIntoWall =
        (this.wallContact === 'left'  && this.lastMoveInput < -0.1) ||
        (this.wallContact === 'right' && this.lastMoveInput >  0.1);

      if (!pushingIntoWall) {
        const counterImpulse =
          -this.body.getMass() * PHYSICS.GRAVITY_Y * (1 - WALL_SLIDE_GRAVITY_SCALE) * dt;
        this.body.applyLinearImpulse(
          planck.Vec2(0, counterImpulse),
          this.body.getWorldCenter(),
          true
        );
      }
    }

    // Platform velocity transfer: carry the player horizontally when standing
    // on a moving dynamic body (e.g. a rope-hung platform).
    if (this.grounded && this.standingOnBodies.size > 0) {
      for (const platformBody of this.standingOnBodies) {
        if (platformBody.getType() !== 'dynamic') continue;

        const platVel = platformBody.getLinearVelocity();
        const isMoving = Math.abs(platVel.x) > 0.05 || Math.abs(platVel.y) > 0.05;
        if (!isMoving) continue;

        // Only transfer horizontal velocity when player isn't actively running.
        // This lets the player "surf" the platform without fighting their own movement.
        if (Math.abs(this.lastMoveInput) < 0.1) {
          const deltaX = platVel.x - vel.x;
          if (Math.abs(deltaX) > 0.05) {
            this.body.applyLinearImpulse(
              planck.Vec2(this.body.getMass() * deltaX * 0.5, 0),
              this.body.getWorldCenter(),
              true
            );
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    const pos = this.getInterpolatedPosition(alpha);

    // Double jump available: subtle outer glow ring
    if (!this.grounded && this.airJumpsRemaining > 0) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, this.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(100, 200, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player body
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Wall contact indicator
    if (this.wallContact) {
      const wallSide = this.wallContact === 'left' ? -1 : 1;
      ctx.beginPath();
      ctx.arc(pos.x + wallSide * this.radius * 0.5, pos.y, this.radius * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fill();
    }

    this.renderGun(ctx, pos);

    // Grounded indicator
    if (this.grounded) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + this.radius + 3, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#44ff44';
      ctx.fill();
    }
  }

  private renderGun(ctx: CanvasRenderingContext2D, pos: { x: number; y: number }): void {
    const gunLength = 25;
    const gunWidth = 6;

    const gunOffsetX = Math.cos(this.aimAngle) * (this.radius * 0.5);
    const gunOffsetY = Math.sin(this.aimAngle) * (this.radius * 0.5);

    const gunStartX = pos.x + gunOffsetX;
    const gunStartY = pos.y + gunOffsetY;
    const gunEndX = pos.x + Math.cos(this.aimAngle) * gunLength;
    const gunEndY = pos.y + Math.sin(this.aimAngle) * gunLength;

    ctx.beginPath();
    ctx.moveTo(gunStartX, gunStartY);
    ctx.lineTo(gunEndX, gunEndY);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = gunWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(gunStartX, gunStartY);
    ctx.lineTo(gunEndX, gunEndY);
    ctx.strokeStyle = '#555555';
    ctx.lineWidth = gunWidth - 2;
    ctx.stroke();

    ctx.lineCap = 'butt';
  }

  // --- Collision callbacks ---

  onFootSensorBegin(platformBody: planck.Body): void {
    this.groundContactCount++;
    this.grounded = true;
    this.standingOnBodies.add(platformBody);
  }

  onFootSensorEnd(platformBody: planck.Body): void {
    this.groundContactCount = Math.max(0, this.groundContactCount - 1);
    this.grounded = this.groundContactCount > 0;
    this.standingOnBodies.delete(platformBody);
  }

  onLeftWallSensorBegin(): void {
    this.leftWallContactCount++;
  }

  onLeftWallSensorEnd(): void {
    this.leftWallContactCount = Math.max(0, this.leftWallContactCount - 1);
  }

  onRightWallSensorBegin(): void {
    this.rightWallContactCount++;
  }

  onRightWallSensorEnd(): void {
    this.rightWallContactCount = Math.max(0, this.rightWallContactCount - 1);
  }

  // --- Getters ---

  getAimAngle(): number { return this.aimAngle; }

  getAimWorldPosition(): { x: number; y: number } {
    return { x: this.aimWorldX, y: this.aimWorldY };
  }

  getGunTipPosition(): { x: number; y: number } {
    // Spawn from player center so projectiles always start inside the player body.
    // Projectiles are masked to only collide with platforms (not the player), so
    // overlap is safe. This prevents explosions from firing inside floors/walls
    // when aiming downward while standing on a surface.
    return this.getPosition();
  }

  // Called when an explosion nearby launches the player — refreshes double jump
  // so rocket-jumping always gives you full air mobility.
  refreshDoubleJump(): void {
    this.airJumpsRemaining = 1;
  }

  isGrounded(): boolean { return this.grounded; }

  getWallContact(): 'left' | 'right' | null { return this.wallContact; }

  getRadius(): number { return this.radius; }

  getVelocity(): { x: number; y: number } {
    if (!this.body) return { x: 0, y: 0 };
    const vel = this.body.getLinearVelocity();
    return {
      x: metersToPixels(vel.x),
      y: metersToPixels(vel.y),
    };
  }
}

// Import at the end to avoid circular dependency issues
import { Projectile } from './Projectile';
