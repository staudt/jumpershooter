export class Crosshair {
  private x = 0;
  private y = 0;
  private size = 20;
  private color = '#ff4444';
  private thickness = 2;
  private gap = 4; // Gap in center
  private dotRadius = 2;
  private visible = true;

  // For gamepad - aim angle indicator
  private showDirectionIndicator = false;

  update(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  // Render the crosshair (call without camera transform for screen-space rendering)
  render(ctx: CanvasRenderingContext2D): void {
    if (!this.visible) return;

    ctx.strokeStyle = this.color;
    ctx.fillStyle = this.color;
    ctx.lineWidth = this.thickness;

    const halfSize = this.size / 2;

    // Horizontal lines (with gap)
    ctx.beginPath();
    ctx.moveTo(this.x - halfSize, this.y);
    ctx.lineTo(this.x - this.gap, this.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.x + this.gap, this.y);
    ctx.lineTo(this.x + halfSize, this.y);
    ctx.stroke();

    // Vertical lines (with gap)
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - halfSize);
    ctx.lineTo(this.x, this.y - this.gap);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.x, this.y + this.gap);
    ctx.lineTo(this.x, this.y + halfSize);
    ctx.stroke();

    // Center dot
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Render with a direction indicator (for gamepad aiming from player position)
  renderWithDirection(
    ctx: CanvasRenderingContext2D,
    playerScreenX: number,
    playerScreenY: number
  ): void {
    if (!this.visible) return;

    // Draw line from player to crosshair
    if (this.showDirectionIndicator) {
      ctx.strokeStyle = 'rgba(255, 68, 68, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(playerScreenX, playerScreenY);
      ctx.lineTo(this.x, this.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Render crosshair
    this.render(ctx);
  }

  setColor(color: string): void {
    this.color = color;
  }

  setSize(size: number): void {
    this.size = Math.max(10, Math.min(50, size));
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
  }

  setShowDirectionIndicator(show: boolean): void {
    this.showDirectionIndicator = show;
  }

  getPosition(): { x: number; y: number } {
    return { x: this.x, y: this.y };
  }

  isVisible(): boolean {
    return this.visible;
  }
}
