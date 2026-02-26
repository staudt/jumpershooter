import { Entity } from './Entity';
import { PhysicsWorld } from '../physics/PhysicsWorld';

export interface ExplosionConfig {
  x: number;
  y: number;
  radius: number; // Max radius in pixels
  force: number;
  duration?: number; // Seconds
  color?: string;
  innerColor?: string;
}

export class Explosion extends Entity {
  private config: ExplosionConfig;
  private currentRadius = 0;
  private maxRadius: number;
  private duration: number;
  private elapsed = 0;
  private appliedForce = false;

  // Particle effects
  private particles: ExplosionParticle[] = [];

  constructor(config: ExplosionConfig) {
    super('explosion');
    this.config = {
      duration: 0.3,
      color: 'rgba(255, 100, 0, 0.6)',
      innerColor: 'rgba(255, 200, 50, 0.8)',
      ...config,
    };
    this.maxRadius = this.config.radius;
    this.duration = this.config.duration!;
  }

  init(physicsWorld: PhysicsWorld): void {
    // No physics body - explosion is visual + impulse only

    // Apply explosion force to nearby bodies
    if (!this.appliedForce) {
      physicsWorld.applyExplosionImpulse(
        { x: this.config.x, y: this.config.y },
        this.config.radius,
        this.config.force
      );
      this.appliedForce = true;
    }

    // Create particles
    this.createParticles();

    // Initialize position for Entity base class
    this.prevPosition = { x: this.config.x, y: this.config.y };
  }

  private createParticles(): void {
    const particleCount = 12 + Math.floor(Math.random() * 8);

    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.5;
      const speed = 50 + Math.random() * 100;
      const size = 3 + Math.random() * 4;
      const lifetime = 0.2 + Math.random() * 0.3;

      this.particles.push({
        x: this.config.x,
        y: this.config.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        lifetime,
        maxLifetime: lifetime,
        color: Math.random() > 0.5 ? '#ff6600' : '#ffcc00',
      });
    }
  }

  update(dt: number): void {
    super.update(dt);

    this.elapsed += dt;

    // Expand explosion circle
    const progress = this.elapsed / this.duration;
    this.currentRadius = this.maxRadius * this.easeOutQuad(progress);

    // Update particles
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.lifetime -= dt;
      particle.vy += 200 * dt; // Gravity on particles
      particle.vx *= 0.98; // Air resistance
      particle.vy *= 0.98;
    }

    // Remove dead particles
    this.particles = this.particles.filter(p => p.lifetime > 0);

    // Destroy when animation complete and particles gone
    if (this.elapsed >= this.duration && this.particles.length === 0) {
      this.destroy();
    }
  }

  private easeOutQuad(t: number): number {
    return 1 - (1 - t) * (1 - t);
  }

  render(ctx: CanvasRenderingContext2D, _alpha: number): void {
    const { x, y } = this.config;
    const progress = this.elapsed / this.duration;

    // Draw expanding circle (fading out)
    if (progress < 1) {
      const alpha = 1 - progress;

      // Outer circle
      ctx.beginPath();
      ctx.arc(x, y, this.currentRadius, 0, Math.PI * 2);
      ctx.fillStyle = this.config.color!.replace('0.6', String(0.6 * alpha));
      ctx.fill();

      // Inner circle
      const innerRadius = this.currentRadius * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, innerRadius, 0, Math.PI * 2);
      ctx.fillStyle = this.config.innerColor!.replace('0.8', String(0.8 * alpha));
      ctx.fill();

      // Core flash (very brief)
      if (progress < 0.2) {
        const coreAlpha = 1 - progress / 0.2;
        ctx.beginPath();
        ctx.arc(x, y, this.currentRadius * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${coreAlpha})`;
        ctx.fill();
      }
    }

    // Draw particles
    for (const particle of this.particles) {
      const particleAlpha = particle.lifetime / particle.maxLifetime;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * particleAlpha, 0, Math.PI * 2);
      ctx.fillStyle = particle.color.replace(')', `, ${particleAlpha})`).replace('rgb', 'rgba');
      // Handle hex colors
      if (particle.color.startsWith('#')) {
        ctx.fillStyle = this.hexToRgba(particle.color, particleAlpha);
      }
      ctx.fill();
    }
  }

  private hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  getPosition(): { x: number; y: number } {
    return { x: this.config.x, y: this.config.y };
  }
}

interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  lifetime: number;
  maxLifetime: number;
  color: string;
}
