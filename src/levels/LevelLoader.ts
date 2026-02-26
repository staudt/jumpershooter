import { LevelData, PlatformData } from './LevelData';

export class LevelLoader {
  async load(path: string): Promise<LevelData> {
    try {
      const response = await fetch(path);

      if (!response.ok) {
        throw new Error(`Failed to load level: ${path} (${response.status})`);
      }

      const data: LevelData = await response.json();
      this.validate(data);
      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Level loading error: ${error.message}`);
      }
      throw error;
    }
  }

  private validate(data: LevelData): void {
    // Check required fields
    if (!data.name || typeof data.name !== 'string') {
      throw new Error('Level missing required field: name');
    }

    if (!data.version || typeof data.version !== 'string') {
      throw new Error('Level missing required field: version');
    }

    if (!data.dimensions) {
      throw new Error('Level missing required field: dimensions');
    }

    if (typeof data.dimensions.width !== 'number' || data.dimensions.width <= 0) {
      throw new Error('Level dimensions.width must be a positive number');
    }

    if (typeof data.dimensions.height !== 'number' || data.dimensions.height <= 0) {
      throw new Error('Level dimensions.height must be a positive number');
    }

    if (!data.playerSpawn) {
      throw new Error('Level missing required field: playerSpawn');
    }

    if (typeof data.playerSpawn.x !== 'number' || typeof data.playerSpawn.y !== 'number') {
      throw new Error('Level playerSpawn must have x and y coordinates');
    }

    if (!Array.isArray(data.platforms)) {
      throw new Error('Level missing required field: platforms (must be array)');
    }

    // Validate each platform
    for (const platform of data.platforms) {
      this.validatePlatform(platform);
    }
  }

  private validatePlatform(platform: PlatformData): void {
    if (!platform.id || typeof platform.id !== 'string') {
      throw new Error('Platform missing required field: id');
    }

    const validTypes = ['static', 'dynamic', 'rope'];
    if (!validTypes.includes(platform.type)) {
      throw new Error(`Platform ${platform.id}: invalid type "${platform.type}"`);
    }

    const validShapes = ['rectangle', 'circle', 'polygon'];
    if (!validShapes.includes(platform.shape)) {
      throw new Error(`Platform ${platform.id}: invalid shape "${platform.shape}"`);
    }

    if (!platform.position || typeof platform.position.x !== 'number' || typeof platform.position.y !== 'number') {
      throw new Error(`Platform ${platform.id}: missing or invalid position`);
    }

    if (!platform.dimensions) {
      throw new Error(`Platform ${platform.id}: missing dimensions`);
    }

    // Validate shape-specific dimensions
    if (platform.shape === 'rectangle') {
      if (typeof platform.dimensions.width !== 'number' || typeof platform.dimensions.height !== 'number') {
        throw new Error(`Platform ${platform.id}: rectangle requires width and height`);
      }
    } else if (platform.shape === 'circle') {
      if (typeof platform.dimensions.radius !== 'number') {
        throw new Error(`Platform ${platform.id}: circle requires radius`);
      }
    } else if (platform.shape === 'polygon') {
      if (!Array.isArray(platform.dimensions.vertices) || platform.dimensions.vertices.length < 3) {
        throw new Error(`Platform ${platform.id}: polygon requires at least 3 vertices`);
      }
    }

    // Validate rope-specific fields
    if (platform.type === 'rope') {
      if (!platform.rope) {
        throw new Error(`Platform ${platform.id}: rope type requires rope configuration`);
      }
      if (typeof platform.rope.anchorX !== 'number' ||
          typeof platform.rope.anchorY !== 'number' ||
          typeof platform.rope.length !== 'number') {
        throw new Error(`Platform ${platform.id}: rope requires anchorX, anchorY, and length`);
      }
    }
  }
}
