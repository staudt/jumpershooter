import { Game } from './Game';

// Entry point
async function main() {
  console.log('JumperShooter - Initializing...');

  try {
    // Create game instance
    const game = new Game('game');

    // Initialize (load level, etc.)
    await game.init();

    // Start the game loop
    game.start();

    // Expose game instance for debugging
    (window as unknown as { game: Game }).game = game;

    console.log('JumperShooter - Ready!');
    console.log('Controls: WASD to move, Space to jump, Mouse to aim, Click to shoot');
    console.log('Press ` (backtick) to toggle debug mode');

  } catch (error) {
    console.error('Failed to start game:', error);

    // Show error on page
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: #ff4444;
      color: white;
      padding: 20px 40px;
      border-radius: 8px;
      font-family: monospace;
      font-size: 16px;
      z-index: 1000;
    `;
    errorDiv.textContent = `Error: ${error instanceof Error ? error.message : 'Unknown error'}`;
    document.body.appendChild(errorDiv);
  }
}

// Run when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}
