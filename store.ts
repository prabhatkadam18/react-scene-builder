import { atom } from 'jotai';
import { SceneDocument, Layer, Scene, Source, Transform, Crop } from './types';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './constants';

// --- Initial State ---
const initialDoc: SceneDocument = {
  version: '1.0.0',
  canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
  scenes: [{ id: 'scene_1', name: 'Default Scene', layerIds: [] }],
  layers: {},
  sources: {},
};

// --- Atoms ---

// The entire document state
export const documentAtom = atom<SceneDocument>(initialDoc);

// History State
export const historyAtom = atom<{ past: SceneDocument[]; future: SceneDocument[] }>({
  past: [],
  future: [],
});

// Runtime Registry for MediaStreams (not saved to JSON)
// Key: sourceId, Value: MediaStream
export const mediaStreamRegistryAtom = atom<Record<string, MediaStream>>({});

// Derived Atoms for easier access
export const scenesAtom = atom(
  (get) => get(documentAtom).scenes,
  (get, set, scenes: Scene[]) => {
    const doc = get(documentAtom);
    set(documentAtom, { ...doc, scenes });
  }
);

export const layersAtom = atom(
  (get) => get(documentAtom).layers,
  (get, set, layers: Record<string, Layer>) => {
    const doc = get(documentAtom);
    set(documentAtom, { ...doc, layers });
  }
);

export const sourcesAtom = atom(
  (get) => get(documentAtom).sources,
  (get, set, sources: Record<string, Source>) => {
    const doc = get(documentAtom);
    set(documentAtom, { ...doc, sources });
  }
);

// Selection State
export const activeSceneIdAtom = atom('scene_1');
export const selectedLayerIdAtom = atom(null as string | null);

// --- Actions (Helper Atoms) ---

// Snapshot: Saves current state to 'past' history
export const snapshotAtom = atom(
  null,
  (get, set) => {
    const currentDoc = get(documentAtom);
    set(historyAtom, (prev) => ({
      past: [...prev.past, currentDoc],
      future: []
    }));
  }
);

// Undo Action
export const undoAtom = atom(
  null,
  (get, set) => {
    const history = get(historyAtom);
    if (history.past.length === 0) return;

    const previous = history.past[history.past.length - 1];
    const newPast = history.past.slice(0, -1);
    const current = get(documentAtom);

    set(documentAtom, previous);
    set(historyAtom, {
      past: newPast,
      future: [current, ...history.future]
    });
  }
);

// Redo Action
export const redoAtom = atom(
  null,
  (get, set) => {
    const history = get(historyAtom);
    if (history.future.length === 0) return;

    const next = history.future[0];
    const newFuture = history.future.slice(1);
    const current = get(documentAtom);

    set(documentAtom, next);
    set(historyAtom, {
      past: [...history.past, current],
      future: newFuture
    });
  }
);

// Add a new layer to the active scene
export const addLayerAtom = atom(
  null,
  (get, set, payload: { layer: Layer; source: Source }) => {
    // Snapshot before adding
    set(snapshotAtom);

    const activeSceneId = get(activeSceneIdAtom);
    const doc = get(documentAtom);
    
    // Add Source
    const newSources = { ...doc.sources, [payload.source.id]: payload.source };
    
    // Add Layer
    const newLayers = { ...doc.layers, [payload.layer.id]: payload.layer };
    
    // Update Scene
    const scenes = doc.scenes.map(s => {
      if (s.id === activeSceneId) {
        return { ...s, layerIds: [...s.layerIds, payload.layer.id] };
      }
      return s;
    });

    set(documentAtom, { ...doc, sources: newSources, layers: newLayers, scenes });
    set(selectedLayerIdAtom, payload.layer.id);
  }
);

// Add a new scene
export const addSceneAtom = atom(
  null,
  (get, set) => {
    set(snapshotAtom);
    const doc = get(documentAtom);
    const newId = `scene_${Date.now()}`;
    const newScene: Scene = {
      id: newId,
      name: `Scene ${doc.scenes.length + 1}`,
      layerIds: []
    };
    set(documentAtom, { ...doc, scenes: [...doc.scenes, newScene] });
    set(activeSceneIdAtom, newId);
  }
);

// Update Layer Transform
export const updateLayerTransformAtom = atom(
  null,
  (get, set, { id, transform }: { id: string; transform: Partial<Transform> }) => {
    const doc = get(documentAtom);
    const layer = doc.layers[id];
    if (!layer) return;

    const newLayer = { 
      ...layer, 
      transform: { ...layer.transform, ...transform } 
    };

    set(documentAtom, {
      ...doc,
      layers: { ...doc.layers, [id]: newLayer }
    });
  }
);

// Update Layer Crop
export const updateLayerCropAtom = atom(
  null,
  (get, set, { id, crop }: { id: string; crop: Partial<Crop> }) => {
    const doc = get(documentAtom);
    const layer = doc.layers[id];
    if (!layer) return;

    const newLayer = {
      ...layer,
      crop: { ...layer.crop, ...crop }
    };

    set(documentAtom, {
      ...doc,
      layers: { ...doc.layers, [id]: newLayer }
    });
  }
);

// Update Layer Crop AND Transform (Atomic update)
export const updateLayerTransformAndCropAtom = atom(
  null,
  (get, set, { id, transform, crop }: { id: string; transform: Partial<Transform>; crop: Partial<Crop> }) => {
    const doc = get(documentAtom);
    const layer = doc.layers[id];
    if (!layer) return;

    const newLayer = {
      ...layer,
      transform: { ...layer.transform, ...transform },
      crop: { ...layer.crop, ...crop }
    };

    set(documentAtom, {
      ...doc,
      layers: { ...doc.layers, [id]: newLayer }
    });
  }
);

// Remove Layer
export const removeLayerAtom = atom(
  null,
  (get, set, layerId: string) => {
    // Snapshot before removing
    set(snapshotAtom);

    const doc = get(documentAtom);
    const activeSceneId = get(activeSceneIdAtom);

    // Remove from active scene
    const scenes = doc.scenes.map(s => {
        if (s.id === activeSceneId) {
            return { ...s, layerIds: s.layerIds.filter(lid => lid !== layerId) };
        }
        return s;
    });

    // Optional: Clean up layer from doc.layers if not used in other scenes (not strictly needed for this simple model)
    const newLayers = { ...doc.layers };
    delete newLayers[layerId];

    set(documentAtom, { ...doc, scenes, layers: newLayers });
    set(selectedLayerIdAtom, null);
  }
);

// Reorder Layer (Z-Index)
export const reorderLayerAtom = atom(
  null,
  (get, set, { layerId, direction }: { layerId: string, direction: 'up' | 'down' }) => {
    set(snapshotAtom);
    const doc = get(documentAtom);
    const activeSceneId = get(activeSceneIdAtom);
    const sceneIndex = doc.scenes.findIndex(s => s.id === activeSceneId);
    if (sceneIndex === -1) return;
    
    const scene = doc.scenes[sceneIndex];
    const layers = [...scene.layerIds];
    const idx = layers.indexOf(layerId);
    if (idx === -1) return;

    // "Up" = higher index (renders on top). "Down" = lower index.
    if (direction === 'up') {
       if (idx < layers.length - 1) {
         [layers[idx], layers[idx+1]] = [layers[idx+1], layers[idx]];
       }
    } else {
       if (idx > 0) {
         [layers[idx], layers[idx-1]] = [layers[idx-1], layers[idx]];
       }
    }

    const newScenes = [...doc.scenes];
    newScenes[sceneIndex] = { ...scene, layerIds: layers };
    set(documentAtom, { ...doc, scenes: newScenes });
  }
);

// Rename Scene
export const updateSceneNameAtom = atom(
  null,
  (get, set, { id, name }: { id: string; name: string }) => {
    const doc = get(documentAtom);
    const scenes = doc.scenes.map(s => s.id === id ? { ...s, name } : s);
    set(documentAtom, { ...doc, scenes });
  }
);

// Rename Layer
export const updateLayerNameAtom = atom(
  null,
  (get, set, { id, name }: { id: string; name: string }) => {
    const doc = get(documentAtom);
    const layer = doc.layers[id];
    if (!layer) return;
    
    set(documentAtom, {
      ...doc,
      layers: { ...doc.layers, [id]: { ...layer, name } }
    });
  }
);

// Toggle Layer Visibility
export const toggleLayerVisibilityAtom = atom(
  null,
  (get, set, layerId: string) => {
    set(snapshotAtom);
    const doc = get(documentAtom);
    const layer = doc.layers[layerId];
    if (!layer) return;
    
    set(documentAtom, {
      ...doc,
      layers: { 
        ...doc.layers, 
        [layerId]: { ...layer, visible: !layer.visible } 
      }
    });
  }
);

// Toggle Layer Lock
export const toggleLayerLockAtom = atom(
  null,
  (get, set, layerId: string) => {
    set(snapshotAtom);
    const doc = get(documentAtom);
    const layer = doc.layers[layerId];
    if (!layer) return;
    
    set(documentAtom, {
      ...doc,
      layers: { 
        ...doc.layers, 
        [layerId]: { ...layer, locked: !layer.locked } 
      }
    });
  }
);
