export interface MouseState {
  x: number; // Canvas X position
  y: number; // Canvas Y position
  leftButton: boolean;
  rightButton: boolean;
}

export class MouseInput {
  private x = 0;
  private y = 0;
  private leftButton = false;
  private rightButton = false;
  private canvas: HTMLCanvasElement;
  private enabled = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('mouseleave', this.onMouseLeave);
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.enabled) return;

    const rect = this.canvas.getBoundingClientRect();
    this.x = e.clientX - rect.left;
    this.y = e.clientY - rect.top;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;

    if (e.button === 0) {
      this.leftButton = true;
    } else if (e.button === 2) {
      this.rightButton = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.leftButton = false;
    } else if (e.button === 2) {
      this.rightButton = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    // Prevent right-click menu
    e.preventDefault();
  };

  private onMouseLeave = (): void => {
    // Release buttons when mouse leaves canvas
    this.leftButton = false;
    this.rightButton = false;
  };

  getState(): MouseState {
    return {
      x: this.x,
      y: this.y,
      leftButton: this.leftButton,
      rightButton: this.rightButton,
    };
  }

  getPosition(): { x: number; y: number } {
    return { x: this.x, y: this.y };
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.leftButton = false;
      this.rightButton = false;
    }
  }

  destroy(): void {
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
  }
}
