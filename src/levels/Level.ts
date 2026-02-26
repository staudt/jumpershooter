import { LevelData, PlatformData } from './LevelData';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { EntityManager } from '../entities/EntityManager';
import { Platform, PlatformConfig } from '../entities/Platform';
import { Player } from '../entities/Player';

export class Level {
  private data: LevelData;

  constructor(data: LevelData) {
    this.data = data;
  }

  // Instantiate all level entities and return the player
  instantiate(
    physicsWorld: PhysicsWorld,
    entityManager: EntityManager
  ): Player {
    // Create platforms
    for (const platformData of this.data.platforms) {
      const platform = this.createPlatform(platformData);
      entityManager.addImmediate(platform);
    }

    // Create player at spawn point
    const player = new Player();
    entityManager.addImmediate(player);

    // Set player position to spawn
    player.setPosition(
      this.data.playerSpawn.x,
      this.data.playerSpawn.y,
      physicsWorld
    );

    return player;
  }

  private createPlatform(data: PlatformData): Platform {
    const config: PlatformConfig = {
      x: data.position.x,
      y: data.position.y,
      width: data.dimensions.width ?? 100,
      height: data.dimensions.height ?? 20,
      type: data.type,
      color: data.properties?.color,
      friction: data.properties?.friction,
      restitution: data.properties?.restitution,
      density: data.properties?.density,
    };

    // Add rope configuration if present
    if (data.type === 'rope' && data.rope) {
      config.ropeAnchor = {
        x: data.rope.anchorX,
        y: data.rope.anchorY,
      };
      config.ropeLength = data.rope.length;
    }

    return new Platform(config);
  }

  getName(): string {
    return this.data.name;
  }

  getVersion(): string {
    return this.data.version;
  }

  getDimensions(): { width: number; height: number } {
    return { ...this.data.dimensions };
  }

  getPlayerSpawn(): { x: number; y: number } {
    return { ...this.data.playerSpawn };
  }

  getPlatformCount(): number {
    return this.data.platforms.length;
  }
}
