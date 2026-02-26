// Type definitions for level JSON format

export interface LevelData {
  name: string;
  version: string;
  dimensions: {
    width: number;
    height: number;
  };
  playerSpawn: {
    x: number;
    y: number;
  };
  platforms: PlatformData[];
  // Future extensions
  enemies?: EnemyData[];
  items?: ItemData[];
  triggers?: TriggerData[];
}

export interface PlatformData {
  id: string;
  type: 'static' | 'dynamic' | 'rope';
  shape: 'rectangle' | 'circle' | 'polygon';
  position: {
    x: number;
    y: number;
  };
  dimensions: {
    width?: number;
    height?: number;
    radius?: number;
    vertices?: { x: number; y: number }[];
  };
  properties?: {
    color?: string;
    friction?: number;
    restitution?: number;
    density?: number;
  };
  rope?: {
    anchorX: number;
    anchorY: number;
    length: number;
  };
}

// Future entity types (placeholders)
export interface EnemyData {
  id: string;
  type: string;
  position: { x: number; y: number };
  properties?: Record<string, unknown>;
}

export interface ItemData {
  id: string;
  type: string;
  position: { x: number; y: number };
  properties?: Record<string, unknown>;
}

export interface TriggerData {
  id: string;
  type: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  action: string;
  properties?: Record<string, unknown>;
}
