export type EventCallback<T = unknown> = (data: T) => void;

export class EventBus {
  private listeners: Map<string, EventCallback[]> = new Map();

  on<T = unknown>(event: string, callback: EventCallback<T>): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback as EventCallback);
  }

  off<T = unknown>(event: string, callback: EventCallback<T>): void {
    const callbacks = this.listeners.get(event);
    if (!callbacks) return;

    const index = callbacks.indexOf(callback as EventCallback);
    if (index !== -1) {
      callbacks.splice(index, 1);
    }
  }

  emit<T = unknown>(event: string, data?: T): void {
    const callbacks = this.listeners.get(event);
    if (!callbacks) return;

    for (const callback of callbacks) {
      callback(data);
    }
  }

  clear(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

// Singleton instance for game-wide events
export const eventBus = new EventBus();

// Event types for type safety
export const GameEvents = {
  PLAYER_JUMP: 'player:jump',
  PLAYER_LAND: 'player:land',
  PLAYER_WALL_CONTACT: 'player:wallContact',
  WEAPON_FIRE: 'weapon:fire',
  PROJECTILE_HIT: 'projectile:hit',
  EXPLOSION: 'explosion',
  LEVEL_LOADED: 'level:loaded',
  CAMERA_SHAKE: 'camera:shake',
} as const;
