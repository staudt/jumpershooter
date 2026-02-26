export interface GamepadState {
  connected: boolean;
  moveX: number; // Left stick X: -1 to 1
  moveY: number; // Left stick Y: -1 to 1
  aimX: number;  // Right stick X: -1 to 1
  aimY: number;  // Right stick Y: -1 to 1
  jump: boolean; // A button (index 0)
  shoot: boolean; // Right trigger (index 7)
}

export class GamepadInput {
  private deadzone = 0.15;
  private active = false;
  private lastInputTime = 0;
  private readonly INACTIVE_TIMEOUT = 5000; // ms before considered inactive

  constructor() {
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
  }

  private onGamepadConnected = (e: GamepadEvent): void => {
    console.log(`Gamepad connected: ${e.gamepad.id}`);
    this.active = true;
    this.lastInputTime = Date.now();
  };

  private onGamepadDisconnected = (e: GamepadEvent): void => {
    console.log(`Gamepad disconnected: ${e.gamepad.id}`);
    this.active = false;
  };

  private applyDeadzone(value: number): number {
    if (Math.abs(value) < this.deadzone) return 0;
    // Remap the value to 0-1 range after deadzone
    const sign = Math.sign(value);
    const magnitude = Math.abs(value);
    return sign * ((magnitude - this.deadzone) / (1 - this.deadzone));
  }

  private hasSignificantInput(gp: Gamepad): boolean {
    // Check if any stick has moved or button pressed
    const leftStickMag = Math.sqrt(gp.axes[0] ** 2 + gp.axes[1] ** 2);
    const rightStickMag = Math.sqrt(gp.axes[2] ** 2 + gp.axes[3] ** 2);

    if (leftStickMag > this.deadzone) return true;
    if (rightStickMag > this.deadzone) return true;

    // Check buttons
    for (const button of gp.buttons) {
      if (button.pressed || button.value > 0.1) return true;
    }

    return false;
  }

  update(): void {
    const gamepads = navigator.getGamepads();
    const gp = gamepads[0]; // Primary gamepad

    if (gp && this.hasSignificantInput(gp)) {
      this.active = true;
      this.lastInputTime = Date.now();
    } else if (Date.now() - this.lastInputTime > this.INACTIVE_TIMEOUT) {
      // Consider gamepad inactive if no input for a while
      // This allows keyboard/mouse to take over
      this.active = false;
    }
  }

  getState(): GamepadState {
    const gamepads = navigator.getGamepads();
    const gp = gamepads[0];

    if (!gp) {
      return this.createEmptyState();
    }

    // Standard gamepad mapping:
    // Axes: 0=LX, 1=LY, 2=RX, 3=RY
    // Buttons: 0=A, 1=B, 2=X, 3=Y, 4=LB, 5=RB, 6=LT, 7=RT

    return {
      connected: true,
      moveX: this.applyDeadzone(gp.axes[0]),
      moveY: this.applyDeadzone(gp.axes[1]),
      aimX: this.applyDeadzone(gp.axes[2]),
      aimY: this.applyDeadzone(gp.axes[3]),
      jump: gp.buttons[0]?.pressed ?? false,
      shoot: (gp.buttons[7]?.value ?? 0) > 0.5, // Right trigger
    };
  }

  private createEmptyState(): GamepadState {
    return {
      connected: false,
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      jump: false,
      shoot: false,
    };
  }

  isActive(): boolean {
    return this.active;
  }

  isConnected(): boolean {
    const gamepads = navigator.getGamepads();
    return gamepads[0] !== null;
  }

  setDeadzone(value: number): void {
    this.deadzone = Math.max(0, Math.min(0.5, value));
  }

  destroy(): void {
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
  }
}
