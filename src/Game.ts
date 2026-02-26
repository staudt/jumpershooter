import { GameLoop } from './core/GameLoop';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { InputManager } from './input/InputManager';
import { Renderer } from './rendering/Renderer';
import { Camera } from './rendering/Camera';
import { Crosshair } from './rendering/Crosshair';
import { EntityManager } from './entities/EntityManager';
import { Player } from './entities/Player';
import { Projectile } from './entities/Projectile';
import { Explosion } from './entities/Explosion';
import { Level } from './levels/Level';
import { ProceduralLevelGenerator, type LayoutType } from './levels/ProceduralLevelGenerator';
import type { LevelData } from './levels/LevelData';
import { CatapultGun } from './weapons/CatapultGun';
import { eventBus, GameEvents } from './core/EventBus';
import { DEBUG_PHYSICS } from './core/Constants';
import type { BodyUserData } from './physics/PhysicsWorld';
import * as planck from 'planck';

export class Game {
  private gameLoop: GameLoop;
  private physicsWorld: PhysicsWorld;
  private inputManager: InputManager;
  private renderer: Renderer;
  private camera: Camera;
  private crosshair: Crosshair;
  private entityManager: EntityManager;
  private player: Player | null = null;
  private weapon: CatapultGun;
  private currentLevel: Level | null = null;

  private debugMode = DEBUG_PHYSICS;

  constructor(canvasId: string) {
    // Get canvas element
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) {
      throw new Error(`Canvas element with id "${canvasId}" not found`);
    }

    // Initialize systems
    this.renderer = new Renderer(canvas);
    this.camera = new Camera(this.renderer.getWidth(), this.renderer.getHeight());
    this.crosshair = new Crosshair();
    this.physicsWorld = new PhysicsWorld();
    this.inputManager = new InputManager(canvas);
    this.entityManager = new EntityManager(this.physicsWorld);
    this.weapon = new CatapultGun();

    // Create game loop
    this.gameLoop = new GameLoop(
      this.update.bind(this),
      this.render.bind(this)
    );

    // Setup collision callbacks
    this.setupCollisions();

    // Setup event listeners
    this.setupEventListeners();

    // Handle window resize
    window.addEventListener('resize', this.onResize.bind(this));
  }

  async init(): Promise<void> {
    try {
      const levelData = this.generateLevel();
      this.loadLevel(levelData);
    } catch (error) {
      console.error('Failed to initialize game:', error);
      throw error;
    }
  }

  private generateLevel(layout?: LayoutType): LevelData {
    const layouts: LayoutType[] = ['arena', 'horizontal', 'vertical'];
    const chosen = layout ?? layouts[Math.floor(Math.random() * layouts.length)];
    const generator = new ProceduralLevelGenerator({ seed: Date.now(), layout: chosen });
    console.log(`Layout: ${chosen}`);
    return generator.generate();
  }

  private loadLevel(levelData: LevelData): void {
    this.currentLevel = new Level(levelData);

    const dims = this.currentLevel.getDimensions();
    this.camera.setWorldBounds(dims.width, dims.height);

    this.player = this.currentLevel.instantiate(this.physicsWorld, this.entityManager);

    const playerPos = this.player.getPosition();
    this.camera.centerOn(playerPos.x, playerPos.y);

    console.log(`Level: ${this.currentLevel.getName()}`);
    console.log(`Dimensions: ${dims.width}x${dims.height}`);
    console.log(`Platforms: ${this.currentLevel.getPlatformCount()}`);
  }

  private reloadLevel(): void {
    this.entityManager.clear();
    this.physicsWorld.flushDestroyQueue();
    this.player = null;
    this.currentLevel = null;

    const levelData = this.generateLevel();
    this.loadLevel(levelData);
  }

  start(): void {
    this.gameLoop.start();
    console.log('Game started!');
  }

  stop(): void {
    this.gameLoop.stop();
    console.log('Game stopped');
  }

  private update(dt: number): void {
    // Update input
    this.inputManager.update();
    const input = this.inputManager.getState();

    // Update player position for gamepad aiming
    if (this.player) {
      const screenPos = this.camera.worldToScreen(
        this.player.getPosition().x,
        this.player.getPosition().y
      );
      this.inputManager.setPlayerPosition(screenPos.x, screenPos.y);
    }

    // Handle player input
    if (this.player) {
      // Convert screen aim position to world position for mouse input
      let worldAimX = input.aimX;
      let worldAimY = input.aimY;

      if (input.aimMode === 'mouse') {
        const worldPos = this.camera.screenToWorld(input.aimX, input.aimY);
        worldAimX = worldPos.x;
        worldAimY = worldPos.y;
      }

      // Create modified input with world coordinates
      const worldInput = {
        ...input,
        aimX: worldAimX,
        aimY: worldAimY,
      };

      this.player.handleInput(worldInput, this.physicsWorld);

      // Handle shooting (continuous fire while holding)
      if (input.shoot && this.weapon.canFire()) {
        const projectile = this.weapon.fire(
          this.player.getGunTipPosition(),
          this.player.getAimAngle(),
          this.physicsWorld
        );

        if (projectile) {
          this.entityManager.add(projectile);
          eventBus.emit(GameEvents.WEAPON_FIRE);
        }
      }
    }

    // Update weapon cooldown
    this.weapon.update(dt);

    // Update all entities
    this.entityManager.update(dt);

    // Step physics
    this.physicsWorld.step(dt);

    // Update camera
    if (this.player) {
      const playerPos = this.player.getPosition();
      this.camera.follow(playerPos.x, playerPos.y);
    }
    this.camera.update(dt);
  }

  private render(alpha: number): void {
    const ctx = this.renderer.getContext();

    // Clear screen
    this.renderer.clear();

    // Apply camera transform
    this.camera.apply(ctx);

    // Render all entities
    this.entityManager.render(ctx, alpha);

    // Debug: render physics bodies
    if (this.debugMode) {
      this.renderPhysicsDebug(ctx);
    }

    // Restore camera transform
    this.camera.restore(ctx);

    // Render UI (screen space)
    this.renderUI(ctx, alpha);
  }

  private renderUI(ctx: CanvasRenderingContext2D, _alpha: number): void {
    const input = this.inputManager.getState();

    // Update and render crosshair
    if (input.aimMode === 'mouse') {
      this.crosshair.update(input.aimX, input.aimY);
      this.crosshair.setShowDirectionIndicator(false);
    } else {
      // For gamepad, show crosshair at aim position relative to player
      if (this.player) {
        const screenPos = this.camera.worldToScreen(
          this.player.getPosition().x,
          this.player.getPosition().y
        );
        const aimWorld = this.player.getAimWorldPosition();
        const aimScreen = this.camera.worldToScreen(aimWorld.x, aimWorld.y);
        this.crosshair.update(aimScreen.x, aimScreen.y);
        this.crosshair.setShowDirectionIndicator(true);
        this.crosshair.renderWithDirection(ctx, screenPos.x, screenPos.y);
        return; // Skip normal render
      }
    }
    this.crosshair.render(ctx);

    // Render debug info
    if (this.debugMode) {
      this.renderDebugInfo(ctx);
    }

    // Render controls hint
    this.renderControlsHint(ctx);
  }

  private renderControlsHint(ctx: CanvasRenderingContext2D): void {
    const hints = [
      'WASD - Move',
      'Space - Jump',
      'Mouse - Aim',
      'Click - Shoot',
      '` - Debug',
      'R - New Arena',
    ];

    ctx.font = '12px monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.textAlign = 'right';

    const x = this.renderer.getWidth() - 10;
    let y = this.renderer.getHeight() - 10 - hints.length * 16;

    for (const hint of hints) {
      ctx.fillText(hint, x, y);
      y += 16;
    }

    ctx.textAlign = 'left';
  }

  private renderDebugInfo(ctx: CanvasRenderingContext2D): void {
    const lines: string[] = [];

    if (this.player) {
      const pos = this.player.getPosition();
      const vel = this.player.getVelocity();
      lines.push(`Pos: ${pos.x.toFixed(0)}, ${pos.y.toFixed(0)}`);
      lines.push(`Vel: ${vel.x.toFixed(1)}, ${vel.y.toFixed(1)}`);
      lines.push(`Grounded: ${this.player.isGrounded()}`);
      lines.push(`Wall: ${this.player.getWallContact() || 'none'}`);
    }

    lines.push(`Entities: ${this.entityManager.count()}`);
    lines.push(`Gamepad: ${this.inputManager.isGamepadConnected() ? 'Connected' : 'None'}`);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#00ff00';

    let y = 20;
    for (const line of lines) {
      ctx.fillText(line, 10, y);
      y += 16;
    }
  }

  private renderPhysicsDebug(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
    ctx.lineWidth = 1;

    this.physicsWorld.forEachBody((body) => {
      const pos = body.getPosition();
      const angle = body.getAngle();

      for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        const shape = fixture.getShape();
        const type = shape.getType();

        ctx.save();
        ctx.translate(
          this.physicsWorld.metersToPixels(pos.x),
          this.physicsWorld.metersToPixels(pos.y)
        );
        ctx.rotate(angle);

        if (fixture.isSensor()) {
          ctx.strokeStyle = 'rgba(255, 255, 0, 0.5)';
        } else {
          ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
        }

        if (type === 'circle') {
          const circle = shape as planck.Circle;
          const radius = this.physicsWorld.metersToPixels(circle.getRadius());
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (type === 'polygon') {
          const polygon = shape as planck.Polygon;
          const vertices = polygon.m_vertices;
          ctx.beginPath();
          for (let i = 0; i < vertices.length; i++) {
            const v = vertices[i];
            const px = this.physicsWorld.metersToPixels(v.x);
            const py = this.physicsWorld.metersToPixels(v.y);
            if (i === 0) {
              ctx.moveTo(px, py);
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.closePath();
          ctx.stroke();
        }

        ctx.restore();
      }
    });
  }

  private setupCollisions(): void {
    const handler = this.physicsWorld.getCollisionHandler();

    // Player foot sensor -> any platform
    handler.onBeginContact('player', 'platform', (fixtureA, fixtureB, _contact) => {
      const userDataA = fixtureA.getBody().getUserData() as BodyUserData | null;
      const isAPlayer = userDataA?.type === 'player';
      const playerFixture = isAPlayer ? fixtureA : fixtureB;
      const platformFixture = isAPlayer ? fixtureB : fixtureA;
      const sensorData = playerFixture.getUserData() as { sensorType?: string } | null;

      if (sensorData?.sensorType === 'foot' && this.player) {
        this.player.onFootSensorBegin(platformFixture.getBody());
      } else if (sensorData?.sensorType === 'wallLeft' && this.player) {
        this.player.onLeftWallSensorBegin();
      } else if (sensorData?.sensorType === 'wallRight' && this.player) {
        this.player.onRightWallSensorBegin();
      }
    });

    handler.onEndContact('player', 'platform', (fixtureA, fixtureB, _contact) => {
      const endUserDataA = fixtureA.getBody().getUserData() as BodyUserData | null;
      const isAPlayer = endUserDataA?.type === 'player';
      const playerFixture = isAPlayer ? fixtureA : fixtureB;
      const platformFixture = isAPlayer ? fixtureB : fixtureA;
      const sensorData = playerFixture.getUserData() as { sensorType?: string } | null;

      if (sensorData?.sensorType === 'foot' && this.player) {
        this.player.onFootSensorEnd(platformFixture.getBody());
      } else if (sensorData?.sensorType === 'wallLeft' && this.player) {
        this.player.onLeftWallSensorEnd();
      } else if (sensorData?.sensorType === 'wallRight' && this.player) {
        this.player.onRightWallSensorEnd();
      }
    });

    // Projectile -> platform collision
    handler.onBeginContact('projectile', 'platform', (fixtureA, fixtureB, _contact) => {
      const projUserDataA = fixtureA.getBody().getUserData() as BodyUserData | null;
      const projectileFixture = projUserDataA?.type === 'projectile' ? fixtureA : fixtureB;
      const body = projectileFixture.getBody();
      const userData = body.getUserData() as { entity?: Projectile } | null;
      const projectile = userData?.entity;

      if (projectile && !projectile.hasAlreadyExploded()) {
        this.createExplosion(projectile);
        projectile.onCollision();
      }
    });

  }

  private createExplosion(projectile: Projectile): void {
    const pos = projectile.getPosition();
    const radius = projectile.getExplosionRadius();
    const explosion = new Explosion({
      x: pos.x,
      y: pos.y,
      radius,
      force: projectile.getExplosionForce(),
    });
    this.entityManager.add(explosion);

    // Camera shake
    this.camera.shake(8, 0.2);

    // If the player is within explosion radius, refresh their double jump.
    // This makes rocket-jumping always give full air mobility regardless of
    // whether the player had already used their double jump mid-air.
    if (this.player) {
      const playerPos = this.player.getPosition();
      const dx = playerPos.x - pos.x;
      const dy = playerPos.y - pos.y;
      if (dx * dx + dy * dy <= radius * radius) {
        this.player.refreshDoubleJump();
      }
    }

    eventBus.emit(GameEvents.EXPLOSION, { x: pos.x, y: pos.y });
  }

  private setupEventListeners(): void {
    window.addEventListener('keydown', (e) => {
      if (e.key === '`' || e.key === 'Backquote') {
        e.preventDefault();
        this.debugMode = !this.debugMode;
        console.log(`Debug mode: ${this.debugMode ? 'ON' : 'OFF'}`);
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.reloadLevel();
      }
    });
  }

  private onResize(): void {
    this.camera.setViewportSize(
      this.renderer.getWidth(),
      this.renderer.getHeight()
    );
  }

  // Clean up resources
  destroy(): void {
    this.gameLoop.stop();
    this.inputManager.destroy();
    this.renderer.destroy();
    this.entityManager.clear();
  }
}
