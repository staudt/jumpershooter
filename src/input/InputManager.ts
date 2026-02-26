import { KeyboardInput } from './KeyboardInput';
import { MouseInput } from './MouseInput';
import { GamepadInput } from './GamepadInput';

export interface InputState {
  // Movement
  moveX: number; // -1 to 1
  moveY: number; // -1 to 1

  // Actions
  jump: boolean;
  jumpPressed: boolean; // True only on the frame jump was pressed
  shoot: boolean;
  shootPressed: boolean; // True only on the frame shoot was pressed

  // Aiming (screen coordinates for mouse, direction for gamepad)
  aimX: number;
  aimY: number;
  aimMode: 'mouse' | 'gamepad';
}

export class InputManager {
  private keyboard: KeyboardInput;
  private mouse: MouseInput;
  private gamepad: GamepadInput;

  private currentState: InputState;
  private previousState: InputState;

  // For gamepad aiming - we need player position to compute aim point
  private playerPosition: { x: number; y: number } = { x: 0, y: 0 };
  private readonly AIM_DISTANCE = 200; // Pixels from player for gamepad aim

  constructor(canvas: HTMLCanvasElement) {
    this.keyboard = new KeyboardInput();
    this.mouse = new MouseInput(canvas);
    this.gamepad = new GamepadInput();

    this.currentState = this.createEmptyState();
    this.previousState = this.createEmptyState();
  }

  update(): void {
    // Save previous state for edge detection
    this.previousState = { ...this.currentState };

    // Update gamepad polling
    this.gamepad.update();

    // Determine which input method is active
    if (this.gamepad.isActive()) {
      this.currentState = this.getGamepadState();
    } else {
      this.currentState = this.getKeyboardMouseState();
    }

    // Calculate "just pressed" states
    this.currentState.jumpPressed =
      this.currentState.jump && !this.previousState.jump;
    this.currentState.shootPressed =
      this.currentState.shoot && !this.previousState.shoot;
  }

  private getKeyboardMouseState(): InputState {
    const kb = this.keyboard.getState();
    const ms = this.mouse.getState();

    return {
      moveX: kb.moveX,
      moveY: kb.moveY,
      jump: kb.jump,
      jumpPressed: false, // Calculated after
      shoot: ms.leftButton,
      shootPressed: false, // Calculated after
      aimX: ms.x,
      aimY: ms.y,
      aimMode: 'mouse',
    };
  }

  private getGamepadState(): InputState {
    const gp = this.gamepad.getState();

    // Convert right stick direction to screen position relative to player
    let aimX = this.playerPosition.x;
    let aimY = this.playerPosition.y;

    const stickMagnitude = Math.sqrt(gp.aimX ** 2 + gp.aimY ** 2);
    if (stickMagnitude > 0.1) {
      // Right stick has input - compute aim point
      aimX = this.playerPosition.x + gp.aimX * this.AIM_DISTANCE;
      aimY = this.playerPosition.y + gp.aimY * this.AIM_DISTANCE;
    }

    return {
      moveX: gp.moveX,
      moveY: gp.moveY,
      jump: gp.jump,
      jumpPressed: false, // Calculated after
      shoot: gp.shoot,
      shootPressed: false, // Calculated after
      aimX,
      aimY,
      aimMode: 'gamepad',
    };
  }

  getState(): InputState {
    return this.currentState;
  }

  // Call this each frame with the player's screen position for gamepad aiming
  setPlayerPosition(x: number, y: number): void {
    this.playerPosition = { x, y };
  }

  // Check if gamepad is the active input method
  isGamepadActive(): boolean {
    return this.gamepad.isActive();
  }

  // Check if any gamepad is connected
  isGamepadConnected(): boolean {
    return this.gamepad.isConnected();
  }

  private createEmptyState(): InputState {
    return {
      moveX: 0,
      moveY: 0,
      jump: false,
      jumpPressed: false,
      shoot: false,
      shootPressed: false,
      aimX: 0,
      aimY: 0,
      aimMode: 'mouse',
    };
  }

  setEnabled(enabled: boolean): void {
    this.keyboard.setEnabled(enabled);
    this.mouse.setEnabled(enabled);
  }

  destroy(): void {
    this.keyboard.destroy();
    this.mouse.destroy();
    this.gamepad.destroy();
  }
}
