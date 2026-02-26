# JumperShooter - Project Context

## Overview
A roguelike 2D physics-based platform shooter with cooperative gameplay potential. Players navigate levels with physics-interactive platforms, wall jumping, and weapons that affect the environment through explosions.

## Tech Stack
- **TypeScript** - Strict mode enabled
- **Vite** - Build tool and dev server
- **Canvas 2D** - Raw canvas rendering (no framework)
- **planck.js** - Box2D physics port for JavaScript/TypeScript

## Project Structure
```
src/
├── main.ts              # Entry point, initializes Game
├── Game.ts              # Main orchestrator class
├── core/                # Core systems
│   ├── Constants.ts     # Game-wide constants
│   ├── GameLoop.ts      # Fixed timestep (60Hz) game loop
│   └── EventBus.ts      # Pub/sub event system
├── physics/             # Physics system
│   ├── PhysicsConstants.ts  # Scale (30px/m), gravity
│   ├── PhysicsWorld.ts      # planck.js World wrapper
│   └── CollisionHandler.ts  # Contact listener
├── input/               # Input handling
│   ├── InputManager.ts  # Unified input facade
│   ├── KeyboardInput.ts # WASD, Space
│   ├── MouseInput.ts    # Position, clicks
│   └── GamepadInput.ts  # Controller support
├── rendering/           # Rendering pipeline
│   ├── Renderer.ts      # Canvas management
│   ├── Camera.ts        # Follow player, shake effects
│   └── Crosshair.ts     # Mouse-following crosshair
├── entities/            # Game entities
│   ├── Entity.ts        # Base class
│   ├── EntityManager.ts # Lifecycle management
│   ├── Player.ts        # Player character
│   ├── Platform.ts      # Static/dynamic/rope platforms
│   ├── Projectile.ts    # Catapult projectile
│   └── Explosion.ts     # Physics impulse + visual
├── weapons/             # Weapon system
│   ├── Weapon.ts        # Base weapon class
│   └── CatapultGun.ts   # Arc-trajectory weapon
└── levels/              # Level system
    ├── LevelData.ts     # Type definitions
    ├── LevelLoader.ts   # JSON loading
    └── Level.ts         # Level instantiation
```

## Key Technical Details

### Physics Scale
- **30 pixels per meter** - Box2D works optimally with objects 0.1-10m
- Player radius: 15px = 0.5m (good Box2D size)
- All physics positions/sizes must be converted

### Coordinate System
- **Canvas**: Y=0 at top, positive down
- **Box2D**: Y=0 at bottom, positive up
- Conversion happens in PhysicsWorld wrapper

### Game Loop
Fixed timestep at 60Hz with render interpolation:
```typescript
while (accumulator >= FIXED_TIMESTEP) {
  update(FIXED_TIMESTEP);
  physicsWorld.step(FIXED_TIMESTEP);
  accumulator -= FIXED_TIMESTEP;
}
render(alpha); // interpolation factor
```

### Entity-Body Binding
- Each Entity owns its planck.Body
- Entity stored in `body.userData` for collision callbacks
- Entity cleanup destroys the body

## Controls
### Keyboard + Mouse
- **WASD** - Movement
- **Space** - Jump
- **Mouse** - Aim (crosshair follows cursor)
- **Left Click** - Shoot

### Gamepad
- **Left Stick** - Movement
- **A Button** - Jump
- **Right Stick** - Aim direction
- **Right Trigger** - Shoot

## Platform Types
1. **static** - Fixed position, unaffected by physics
2. **dynamic** - Moves when pushed/shot, affected by gravity
3. **rope** - Hangs from anchor point, swings

## Level Format (JSON)
```json
{
  "name": "Level Name",
  "version": "1.0",
  "dimensions": { "width": 2000, "height": 1200 },
  "playerSpawn": { "x": 100, "y": 600 },
  "platforms": [
    {
      "id": "ground",
      "type": "static",
      "shape": "rectangle",
      "position": { "x": 600, "y": 750 },
      "dimensions": { "width": 1200, "height": 100 },
      "properties": { "color": "#4a4a4a" }
    }
  ]
}
```

## Current Status
- [x] Project setup (package.json, tsconfig, vite.config, index.html)
- [x] Core infrastructure (GameLoop, Constants, EventBus)
- [x] Physics foundation (PhysicsWorld, CollisionHandler)
- [x] Input system (Keyboard, Mouse, Gamepad, InputManager)
- [x] Rendering pipeline (Renderer, Camera, Crosshair)
- [x] Entity system (Entity, EntityManager, Platform)
- [x] Player character (movement, jumping, wall-bounce, aiming)
- [x] Weapons & projectiles (CatapultGun, Projectile, Explosion)
- [x] Level system (LevelData, LevelLoader, Level, test-map.json)
- [x] Game integration (Game.ts, main.ts)

## Debug Controls
- **`** (backtick) - Toggle physics debug visualization

## Commands
```bash
npm install     # Install dependencies
npm run dev     # Start dev server
npm run build   # Build for production
npm run preview # Preview production build
```

## Future Features (Not Yet Implemented)
- Cooperative multiplayer (local first, then networked)
- More weapon types
- Enemies
- Roguelike progression
- Procedural level generation
