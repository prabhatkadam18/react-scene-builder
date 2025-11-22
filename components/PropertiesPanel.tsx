import React from 'react';
import { useAtom } from 'jotai';
import { documentAtom, selectedLayerIdAtom, updateLayerTransformAtom, removeLayerAtom, updateLayerNameAtom, toggleLayerLockAtom, toggleLayerVisibilityAtom } from '../store';
import { Sliders, Move, Crop, Lock, Unlock, Eye, EyeOff, Trash2 } from 'lucide-react';

export const PropertiesPanel = () => {
  const [doc] = useAtom(documentAtom);
  const [selectedId] = useAtom(selectedLayerIdAtom);
  const [, updateTransform] = useAtom(updateLayerTransformAtom);
  const [, removeLayer] = useAtom(removeLayerAtom);
  const [, updateLayerName] = useAtom(updateLayerNameAtom);
  const [, toggleLock] = useAtom(toggleLayerLockAtom);
  const [, toggleVisibility] = useAtom(toggleLayerVisibilityAtom);

  if (!selectedId) {
    return (
      <div className="h-full p-4 text-neutral-500 flex flex-col items-center justify-center text-sm">
        <span>No layer selected</span>
      </div>
    );
  }

  const layer = doc.layers[selectedId];
  if (!layer) return null;

  const handleChange = (key: string, value: number) => {
    if (layer.locked) return; // Prevent changes if locked
    updateTransform({ id: selectedId, transform: { [key]: value } });
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-6 bg-neutral-900 text-neutral-200 border-l border-neutral-800">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex-1 mr-2">
            <input 
                type="text"
                className="w-full bg-transparent font-semibold text-sm uppercase tracking-wider text-blue-400 border-b border-transparent hover:border-neutral-700 focus:border-blue-500 outline-none py-1"
                value={layer.name}
                onChange={(e) => updateLayerName({ id: selectedId, name: e.target.value })}
                placeholder="LAYER NAME"
            />
        </div>
        <button 
          onClick={() => removeLayer(selectedId)}
          className="text-red-400 hover:text-red-300 transition-colors p-1 hover:bg-neutral-800 rounded"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Transform Section */}
      <div className={`space-y-4 ${layer.locked ? 'opacity-50 pointer-events-none' : ''}`}>
        <div className="flex items-center space-x-2 text-xs font-medium text-neutral-400 border-b border-neutral-800 pb-2">
          <Move size={12} />
          <span>TRANSFORM</span>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Position X</label>
            <input 
              type="number" 
              className="w-full bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm focus:border-blue-500 outline-none"
              value={Math.round(layer.transform.x)}
              onChange={(e) => handleChange('x', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Position Y</label>
            <input 
              type="number" 
              className="w-full bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm focus:border-blue-500 outline-none"
              value={Math.round(layer.transform.y)}
              onChange={(e) => handleChange('y', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Width</label>
            <input 
              type="number" 
              className="w-full bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm focus:border-blue-500 outline-none"
              value={Math.round(layer.transform.width)}
              onChange={(e) => handleChange('width', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Height</label>
            <input 
              type="number" 
              className="w-full bg-neutral-800 border border-neutral-700 rounded px-2 py-1 text-sm focus:border-blue-500 outline-none"
              value={Math.round(layer.transform.height)}
              onChange={(e) => handleChange('height', Number(e.target.value))}
            />
          </div>
        </div>

        <div className="space-y-1">
            <label className="text-xs text-neutral-500">Rotation (deg)</label>
            <input 
              type="range" 
              min="0" max="360"
              className="w-full accent-blue-500 h-1 bg-neutral-700 rounded cursor-pointer"
              value={layer.transform.rotation}
              onChange={(e) => handleChange('rotation', Number(e.target.value))}
            />
            <div className="flex justify-between text-xs text-neutral-500">
              <span>0°</span>
              <span>{Math.round(layer.transform.rotation)}°</span>
              <span>360°</span>
            </div>
        </div>

        <div className="space-y-1">
            <label className="text-xs text-neutral-500">Opacity</label>
            <input 
              type="range" 
              min="0" max="1" step="0.01"
              className="w-full accent-blue-500 h-1 bg-neutral-700 rounded cursor-pointer"
              value={layer.transform.opacity}
              onChange={(e) => handleChange('opacity', Number(e.target.value))}
            />
        </div>
      </div>

      {/* Appearance */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center space-x-2 text-xs font-medium text-neutral-400 border-b border-neutral-800 pb-2">
          <Sliders size={12} />
          <span>APPEARANCE</span>
        </div>
        
        {/* Visible Toggle */}
        <div className="flex items-center justify-between">
           <span className="text-sm text-neutral-300">Visible</span>
           <button 
             onClick={() => toggleVisibility(selectedId)}
             className={`p-1 rounded transition-colors ${layer.visible ? 'text-blue-400 hover:text-blue-300' : 'text-neutral-500 hover:text-neutral-400'}`}
           >
              {layer.visible ? <Eye size={18} /> : <EyeOff size={18} />}
           </button>
        </div>

        {/* Locked Toggle */}
        <div className="flex items-center justify-between">
           <span className="text-sm text-neutral-300">Locked</span>
           <button 
              onClick={() => toggleLock(selectedId)}
              className={`p-1 rounded transition-colors ${layer.locked ? 'text-yellow-400 hover:text-yellow-300' : 'text-neutral-500 hover:text-neutral-400'}`}
           >
              {layer.locked ? <Lock size={18} /> : <Unlock size={18} />}
           </button>
        </div>
      </div>

    </div>
  );
};
