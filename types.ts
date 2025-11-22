export interface Transform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
}

export interface Crop {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export enum SourceType {
  CAMERA = 'CAMERA',
  SCREEN = 'SCREEN',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  TEXT = 'TEXT'
}

export interface Source {
  id: string;
  type: SourceType;
  name: string;
  // For media streams
  deviceId?: string;
  label?: string; // Human readable label (e.g. "Logitech C920", "Screen 1")
  streamId?: string; // Reference to live MediaStream object in registry
  // For static assets
  url?: string;
}

export interface Layer {
  id: string;
  name: string;
  sourceId: string;
  type: SourceType; // Denormalized for easier rendering
  transform: Transform;
  crop: Crop;
  visible: boolean;
  locked: boolean;
}

export interface Scene {
  id: string;
  name: string;
  layerIds: string[]; // Order determines render order (bottom to top)
}

export interface SceneDocument {
  version: string;
  canvas: {
    width: number;
    height: number;
  };
  scenes: Scene[];
  layers: Record<string, Layer>;
  sources: Record<string, Source>;
}