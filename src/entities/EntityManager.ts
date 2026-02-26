import { Entity } from './Entity';
import { PhysicsWorld } from '../physics/PhysicsWorld';

export class EntityManager {
  private entities: Map<number, Entity> = new Map();
  private entitiesToAdd: Entity[] = [];
  private physicsWorld: PhysicsWorld;

  constructor(physicsWorld: PhysicsWorld) {
    this.physicsWorld = physicsWorld;
  }

  // Add entity (will be initialized and added at start of next update)
  add(entity: Entity): void {
    this.entitiesToAdd.push(entity);
  }

  // Immediately add and initialize entity
  addImmediate(entity: Entity): void {
    entity.init(this.physicsWorld);
    this.entities.set(entity.id, entity);
  }

  // Remove entity by ID
  remove(id: number): void {
    const entity = this.entities.get(id);
    if (entity) {
      entity.destroy();
    }
  }

  // Get entity by ID
  get(id: number): Entity | undefined {
    return this.entities.get(id);
  }

  // Get all entities of a specific type
  getByType<T extends Entity>(type: string): T[] {
    const result: T[] = [];
    for (const entity of this.entities.values()) {
      if (entity.type === type && entity.active) {
        result.push(entity as T);
      }
    }
    return result;
  }

  // Get first entity of a specific type
  getFirstByType<T extends Entity>(type: string): T | null {
    for (const entity of this.entities.values()) {
      if (entity.type === type && entity.active) {
        return entity as T;
      }
    }
    return null;
  }

  // Update all entities
  update(dt: number): void {
    // Add pending entities
    for (const entity of this.entitiesToAdd) {
      entity.init(this.physicsWorld);
      this.entities.set(entity.id, entity);
    }
    this.entitiesToAdd = [];

    // Update entities and collect those marked for removal
    const toRemove: number[] = [];

    for (const entity of this.entities.values()) {
      if (entity.markedForRemoval) {
        toRemove.push(entity.id);
        continue;
      }

      if (entity.active) {
        entity.update(dt);
      }
    }

    // Remove destroyed entities
    for (const id of toRemove) {
      const entity = this.entities.get(id);
      if (entity) {
        entity.cleanup(this.physicsWorld);
        this.entities.delete(id);
      }
    }
  }

  // Render all entities
  render(ctx: CanvasRenderingContext2D, alpha: number): void {
    // Sort entities by type for consistent render order
    const sortedEntities = Array.from(this.entities.values())
      .filter(e => e.active)
      .sort((a, b) => this.getRenderOrder(a.type) - this.getRenderOrder(b.type));

    for (const entity of sortedEntities) {
      entity.render(ctx, alpha);
    }
  }

  // Define render order (lower numbers render first/behind)
  private getRenderOrder(type: string): number {
    const order: Record<string, number> = {
      'platform': 0,
      'projectile': 1,
      'explosion': 2,
      'player': 3,
    };
    return order[type] ?? 1;
  }

  // Get entity count
  count(): number {
    return this.entities.size;
  }

  // Get count by type
  countByType(type: string): number {
    let count = 0;
    for (const entity of this.entities.values()) {
      if (entity.type === type && entity.active) {
        count++;
      }
    }
    return count;
  }

  // Clear all entities
  clear(): void {
    for (const entity of this.entities.values()) {
      entity.cleanup(this.physicsWorld);
    }
    this.entities.clear();
    this.entitiesToAdd = [];
  }

  // Iterate all active entities
  forEach(callback: (entity: Entity) => void): void {
    for (const entity of this.entities.values()) {
      if (entity.active) {
        callback(entity);
      }
    }
  }
}
