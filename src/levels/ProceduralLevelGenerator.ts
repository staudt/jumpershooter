import type { LevelData, PlatformData } from './LevelData';

// ===== Layout Types =====
export type LayoutType = 'arena' | 'horizontal' | 'vertical';

interface LayoutConfig {
  width: number;
  height: number;
  cols: number;
  rows: number;
  minPlatWidth: number;
  maxPlatWidth: number;
  defaultDensity: number;
  defaultRopeCount: number;
  name: string;
}

// cellHeight * 0.72 must be < 162px (max jump height) for all layouts
const LAYOUT_CONFIGS: Record<LayoutType, LayoutConfig> = {
  arena: {
    // cellH=200 → gap=144px ✓
    width: 1200, height: 900, cols: 5, rows: 4,
    minPlatWidth: 80,  maxPlatWidth: 200,
    defaultDensity: 0.60, defaultRopeCount: 1,
    name: 'Arena',
  },
  horizontal: {
    // cellH=217 → gap=156px ✓
    width: 2400, height: 750, cols: 9, rows: 3,
    minPlatWidth: 100, maxPlatWidth: 280,
    defaultDensity: 0.70, defaultRopeCount: 1,
    name: 'Stage',
  },
  vertical: {
    // cellH=190 → gap=137px ✓
    width: 900, height: 2000, cols: 4, rows: 10,
    minPlatWidth: 60,  maxPlatWidth: 160,
    defaultDensity: 0.55, defaultRopeCount: 3,
    name: 'Tower',
  },
};

// ===== Constants =====
const WALL_THICK = 50;
const PLAT_HEIGHT = 20;
const PLAYER_RADIUS = 15;

// ===== Color Palettes =====
const PALETTE = {
  boundary: '#2e2e3a',
  static: ['#4a6fa5', '#3d7a6e', '#5c5f8a', '#4e7c6f', '#607a9a'],
  dynamic: ['#c0392b', '#e67e22', '#8e44ad', '#c0a030'],
  rope: ['#8b5a2b', '#a0522d', '#7a5230'],
};

// ===== Style Presets =====
type StylePreset = 'default' | 'sparse' | 'dense' | 'chaotic';

interface StyleConfig {
  density: number;
  dynamicBoxRatio: number;
}

const STYLE_PRESETS: Record<StylePreset, StyleConfig> = {
  default: { density: -1,   dynamicBoxRatio: 0.15 }, // -1 = use layout default
  sparse:  { density: 0.35, dynamicBoxRatio: 0.10 },
  dense:   { density: 0.85, dynamicBoxRatio: 0.05 },
  chaotic: { density: 0.65, dynamicBoxRatio: 0.45 },
};

// ===== Interfaces =====
export interface GeneratorParams {
  seed?: number;
  layout?: LayoutType;
  width?: number;
  height?: number;
  density?: number;
  style?: StylePreset;
  dynamicBoxRatio?: number;
  ropeCount?: number;
  name?: string;
}

interface GridCell {
  col: number;
  row: number;
  occupied: boolean;
  x: number;
  y: number;
  width: number;
}

// ===== Generator =====
export class ProceduralLevelGenerator {
  private seed: number;
  private layout: LayoutType;
  private width: number;
  private height: number;
  private gridCols: number;
  private gridRows: number;
  private minPlatWidth: number;
  private maxPlatWidth: number;
  private density: number;
  private dynamicBoxRatio: number;
  private ropeCount: number;
  private levelName: string;
  private rng: () => number;
  private platCounter = 0;

  constructor(params: GeneratorParams = {}) {
    const style = params.style ?? 'default';
    const preset = STYLE_PRESETS[style];
    const layout = params.layout ?? 'arena';
    const lc = LAYOUT_CONFIGS[layout];

    this.seed = params.seed !== undefined ? params.seed : Date.now();
    this.layout = layout;
    this.width = params.width ?? lc.width;
    this.height = params.height ?? lc.height;
    this.gridCols = lc.cols;
    this.gridRows = lc.rows;
    this.minPlatWidth = lc.minPlatWidth;
    this.maxPlatWidth = lc.maxPlatWidth;
    // Style 'default' defers to layout's density; other styles override
    this.density = params.density ?? (preset.density < 0 ? lc.defaultDensity : preset.density);
    this.dynamicBoxRatio = params.dynamicBoxRatio ?? preset.dynamicBoxRatio;
    this.ropeCount = params.ropeCount ?? lc.defaultRopeCount;
    this.levelName = params.name ?? lc.name;

    this.rng = this.initRng(this.seed);
  }

  generate(): LevelData {
    this.platCounter = 0;
    const platforms: PlatformData[] = [];

    this.buildBoundaries(platforms);
    const grid = this.buildGrid();
    this.enforceConnectivity(grid);
    this.emitPlatforms(grid, platforms);

    const spawn = this.selectSpawn(grid);

    return {
      name: `${this.levelName} #${this.seed}`,
      version: '1.0',
      dimensions: { width: this.width, height: this.height },
      playerSpawn: spawn,
      platforms,
    };
  }

  // ===== PRNG: Mulberry32 =====
  private initRng(seed: number): () => number {
    let s = (seed === 0 ? 1 : seed) >>> 0;
    return (): number => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ===== Step 1: Boundaries =====
  private buildBoundaries(out: PlatformData[]): void {
    const w = this.width;
    const h = this.height;
    const t = WALL_THICK;
    const color = PALETTE.boundary;

    out.push(this.makeRect('boundary-floor',      w / 2,     h - t / 2, w,  t, 'static', color));
    out.push(this.makeRect('boundary-ceiling',    w / 2,     t / 2,     w,  t, 'static', color));
    out.push(this.makeRect('boundary-wall-left',  t / 2,     h / 2,     t,  h, 'static', color));
    out.push(this.makeRect('boundary-wall-right', w - t / 2, h / 2,     t,  h, 'static', color));
  }

  // ===== Step 2: Build grid =====
  private buildGrid(): GridCell[][] {
    const innerLeft   = WALL_THICK;
    const innerRight  = this.width - WALL_THICK;
    const innerTop    = WALL_THICK;
    const innerBottom = this.height - WALL_THICK;

    const cellW = (innerRight - innerLeft) / this.gridCols;
    const cellH = (innerBottom - innerTop) / this.gridRows;

    const grid: GridCell[][] = [];

    for (let row = 0; row < this.gridRows; row++) {
      grid[row] = [];
      for (let col = 0; col < this.gridCols; col++) {
        const baseCellX = innerLeft + col * cellW + cellW / 2;
        // 72% down each cell keeps vertical gap within jump range for all layouts
        const baseCellY = innerTop + row * cellH + cellH * 0.72;

        const jitterX = this.rngFloat(-cellW * 0.2, cellW * 0.2);
        const jitterY = this.rngFloat(-cellH * 0.1, cellH * 0.1);

        const x = this.clamp(
          baseCellX + jitterX,
          innerLeft  + this.minPlatWidth / 2 + 10,
          innerRight - this.minPlatWidth / 2 - 10
        );
        const y = this.clamp(
          baseCellY + jitterY,
          innerTop + 60,
          innerBottom - 60
        );

        const platWidth = this.rngInt(this.minPlatWidth, this.maxPlatWidth);
        const occupied  = this.rng() < this.density;

        grid[row][col] = { col, row, occupied, x, y, width: platWidth };
      }
    }

    return grid;
  }

  // ===== Step 3: Connectivity enforcement =====
  private enforceConnectivity(grid: GridCell[][]): void {
    // If two consecutive rows are both empty, force a platform in the lower row
    for (let row = 0; row < this.gridRows - 1; row++) {
      const rowEmpty     = grid[row].every(c => !c.occupied);
      const nextRowEmpty = grid[row + 1].every(c => !c.occupied);

      if (rowEmpty && nextRowEmpty) {
        const forcedCol = this.rngInt(1, this.gridCols - 2);
        grid[row][forcedCol].occupied = true;
      }
    }

    // Bottom row: ensure enough platforms to land on
    // More cols = more required platforms (horizontal levels need wider coverage)
    const minBottom = Math.max(2, Math.floor(this.gridCols / 2.5));
    const bottomRow = grid[this.gridRows - 1];
    const bottomOccupied = bottomRow.filter(c => c.occupied).length;

    if (bottomOccupied < minBottom) {
      const step = Math.floor(this.gridCols / (minBottom + 1));
      for (let i = 0; i < minBottom; i++) {
        const col = this.clamp(step * (i + 1), 0, this.gridCols - 1);
        bottomRow[col].occupied = true;
      }
    }
  }

  // ===== Step 4: Emit platforms from grid =====
  private emitPlatforms(grid: GridCell[][], out: PlatformData[]): void {
    const occupiedCells: GridCell[] = [];
    for (let row = 0; row < this.gridRows; row++) {
      for (let col = 0; col < this.gridCols; col++) {
        if (grid[row][col].occupied) {
          occupiedCells.push(grid[row][col]);
        }
      }
    }

    const shuffled = this.shuffle(occupiedCells);

    let ropeRemaining    = this.ropeCount;
    let dynamicRemaining = Math.round(shuffled.length * this.dynamicBoxRatio);

    for (const cell of shuffled) {
      // Rope platforms: only on upper rows, and vertical layouts prefer them more
      const ropeRowLimit = this.layout === 'vertical'
        ? this.gridRows - 3  // allow ropes in more rows for vertical
        : this.gridRows - 2;

      if (ropeRemaining > 0 && cell.row <= ropeRowLimit) {
        const emitted = this.tryEmitRope(cell, out);
        if (emitted) {
          ropeRemaining--;
          continue;
        }
      }

      if (dynamicRemaining > 0) {
        this.emitDynamicBox(cell, out);
        dynamicRemaining--;
        continue;
      }

      const color = this.rngPick(PALETTE.static);
      out.push(this.makeRect(
        this.nextId(),
        cell.x, cell.y,
        cell.width, PLAT_HEIGHT,
        'static', color
      ));
    }
  }

  private tryEmitRope(cell: GridCell, out: PlatformData[]): boolean {
    const minRopeLen = 80;
    const maxAnchorDist = this.rngInt(200, 280);
    const innerTop = WALL_THICK + 10;

    let anchorY = cell.y - maxAnchorDist;
    anchorY = Math.max(innerTop, anchorY);

    const ropeLength = cell.y - anchorY;
    if (ropeLength < minRopeLen) return false;

    const anchorX = cell.x + this.rngFloat(-20, 20);
    const color = this.rngPick(PALETTE.rope);

    out.push({
      id: this.nextId(),
      type: 'rope',
      shape: 'rectangle',
      position: { x: cell.x, y: cell.y },
      dimensions: { width: cell.width, height: PLAT_HEIGHT },
      properties: { color, density: 1.5 },
      rope: { anchorX, anchorY, length: ropeLength },
    });
    return true;
  }

  private emitDynamicBox(_cell: GridCell, out: PlatformData[]): void {
    const size = this.rngInt(40, 65);
    const color = this.rngPick(PALETTE.dynamic);

    const floorY = this.height - WALL_THICK;
    const boxY   = floorY - size / 2 - 2;

    const innerLeft  = WALL_THICK + size;
    const innerRight = this.width - WALL_THICK - size;
    const boxX = this.rngFloat(innerLeft, innerRight);

    out.push(this.makeRect(
      this.nextId(),
      boxX, boxY,
      size, size,
      'dynamic', color,
      1.5
    ));
  }

  // ===== Step 5: Player spawn =====
  private selectSpawn(grid: GridCell[][]): { x: number; y: number } {
    const bottomRow = grid[this.gridRows - 1];
    const leftCells = bottomRow.filter(c => c.occupied).sort((a, b) => a.x - b.x);

    if (leftCells.length > 0) {
      const plat = leftCells[0];
      return {
        x: plat.x,
        y: plat.y - PLAT_HEIGHT / 2 - PLAYER_RADIUS - 2,
      };
    }

    return {
      x: this.width / 2,
      y: this.height - WALL_THICK - PLAYER_RADIUS - 5,
    };
  }

  // ===== Helpers =====
  private makeRect(
    id: string,
    x: number, y: number,
    w: number, h: number,
    type: 'static' | 'dynamic' | 'rope',
    color: string,
    density?: number
  ): PlatformData {
    const platform: PlatformData = {
      id,
      type,
      shape: 'rectangle',
      position: { x: Math.round(x), y: Math.round(y) },
      dimensions: { width: Math.round(w), height: Math.round(h) },
      properties: { color },
    };
    if (density !== undefined) {
      platform.properties!.density = density;
    }
    return platform;
  }

  private shuffle<T>(arr: T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.rngInt(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  private rngFloat(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private rngInt(min: number, max: number): number {
    return Math.floor(this.rng() * (max - min + 1)) + min;
  }

  private rngPick<T>(arr: T[]): T {
    return arr[Math.floor(this.rng() * arr.length)];
  }

  private nextId(): string {
    return `plat-${this.platCounter++}`;
  }
}
