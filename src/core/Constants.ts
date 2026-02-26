// Game-wide constants

// Physics
export const PIXELS_PER_METER = 30;
export const GRAVITY = -30; // m/s² (negative because Box2D Y is up)

// Game loop
export const FIXED_TIMESTEP = 1 / 60; // 60 Hz physics
export const MAX_FRAME_TIME = 0.25; // Prevent spiral of death

// Player
export const PLAYER_RADIUS = 15; // pixels
export const PLAYER_MOVE_SPEED = 8; // m/s
export const PLAYER_JUMP_IMPULSE = -18; // m/s (negative = up in canvas coords)
export const PLAYER_WALL_JUMP_IMPULSE_X = 10;
export const PLAYER_WALL_JUMP_IMPULSE_Y = -14; // negative = up in canvas coords
export const WALL_JUMP_COOLDOWN = 0.2; // seconds
export const WALL_JUMP_COYOTE_TIME = 0.12; // grace period after leaving wall (seconds)
export const WALL_SLIDE_GRAVITY_SCALE = 0.3; // fraction of gravity while wall-sliding
export const PLAYER_DOUBLE_JUMP_IMPULSE = -13; // m/s, slightly weaker than ground jump

// Weapons
export const CATAPULT_FIRE_RATE = 4; // shots per second
export const CATAPULT_PROJECTILE_SPEED = 25; // m/s
export const CATAPULT_EXPLOSION_RADIUS = 100; // pixels
export const CATAPULT_EXPLOSION_FORCE = 50;

// Rendering
export const BACKGROUND_COLOR = '#1a1a2e';
export const DEBUG_PHYSICS = false; // Set true to see physics bodies
