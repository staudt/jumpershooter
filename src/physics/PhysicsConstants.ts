// Physics-specific constants for planck.js integration

export const PHYSICS = {
  // Scale conversion
  PIXELS_PER_METER: 30,

  // World settings
  GRAVITY_X: 0,
  GRAVITY_Y: 30, // Positive because Canvas Y is down (0 at top)

  // Simulation quality
  VELOCITY_ITERATIONS: 8,
  POSITION_ITERATIONS: 3,

  // Default fixture properties
  DEFAULT_FRICTION: 0.3,
  DEFAULT_RESTITUTION: 0.1,
  DEFAULT_DENSITY: 1.0,

  // Platform-specific
  PLATFORM_FRICTION: 0.6,
  PLATFORM_DENSITY: 2.0,

  // Collision categories (bitmask)
  CATEGORY: {
    PLAYER: 0x0001,
    PLATFORM: 0x0002,
    PROJECTILE: 0x0004,
    SENSOR: 0x0008,
  },
} as const;

// Utility functions for coordinate conversion
export function pixelsToMeters(pixels: number): number {
  return pixels / PHYSICS.PIXELS_PER_METER;
}

export function metersToPixels(meters: number): number {
  return meters * PHYSICS.PIXELS_PER_METER;
}

// Convert canvas Y (top-down) to Box2D Y (bottom-up) for a given world height
export function canvasYToPhysicsY(canvasY: number, worldHeight: number): number {
  return worldHeight - canvasY;
}

export function physicsYToCanvasY(physicsY: number, worldHeight: number): number {
  return worldHeight - physicsY;
}
