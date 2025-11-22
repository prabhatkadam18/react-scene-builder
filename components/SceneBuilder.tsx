import React, { useState, useEffect, useRef } from 'react';
import { CanvasRenderer } from './CanvasRenderer';
import { PropertiesPanel } from './PropertiesPanel';
import { OverlayEditor } from './OverlayEditor';
import { SourcePicker } from './SourcePicker';
import { Layers, Video, Download, Plus, ChevronUp, ChevronDown, Trash2, Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import { useAtom } from 'jotai';
import { documentAtom, scenesAtom, activeSceneIdAtom, selectedLayerIdAtom, undoAtom, redoAtom, addSceneAtom, reorderLayerAtom, removeLayerAtom, updateSceneNameAtom, updateLayerNameAtom, toggleLayerVisibilityAtom, toggleLayerLockAtom } from '../store';
import { WORKSPACE_SCALE } from '../constants';

interface SceneBuilderProps {
  className?: string;
  onSave?: (json: string) => void;
  onStreamStart?: (stream: MediaStream) => void;
}

export const SceneBuilder: React.FC<SceneBuilderProps> = ({ className, onSave, onStreamStart }) => {
  const [canvasRef, setCanvasRef] = useState<HTMLCanvasElement | null>(null);
  const [scenes] = useAtom(scenesAtom);
  const [activeSceneId, setActiveSceneId] = useAtom(activeSceneIdAtom);
  const [doc] = useAtom(documentAtom);
  const [selectedLayerId, setSelectedLayer] = useAtom(selectedLayerIdAtom);
  
  // Actions
  const [, undo] = useAtom(undoAtom);
  const [, redo] = useAtom(redoAtom);
  const [, addScene] = useAtom(addSceneAtom);
  const [, reorderLayer] = useAtom(reorderLayerAtom);
  const [, removeLayer] = useAtom(removeLayerAtom);
  const [, updateSceneName] = useAtom(updateSceneNameAtom);
  const [, updateLayerName] = useAtom(updateLayerNameAtom);
  const [, toggleVisibility] = useAtom(toggleLayerVisibilityAtom);
  const [, toggleLock] = useAtom(toggleLayerLockAtom);

  // Renaming State
  const [editingItem, setEditingItem] = useState<{id: string, type: 'scene' | 'layer', name: string} | null>(null);

  // Panning State
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLElement>(null);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      
      // Ignore if typing in an input
      if (target.matches('input, textarea')) return;

      // Panning Hotkey (Space)
      // If focus is on a button, Space normally clicks it. We prevent this to allow Panning.
      if (e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          
          if (target.matches('button')) {
            target.blur(); // Remove focus from button so it doesn't look active
          }

          setIsSpacePressed(true);
      }

      // Undo/Redo
      if (e.metaKey || e.ctrlKey) {
        if (e.key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            redo();
          } else {
            undo();
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') {
            setIsSpacePressed(false);
            setIsPanning(false);
            isPanningRef.current = false;
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
    };
  }, [undo, redo]);

  // Wheel / Touchpad Panning
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
          e.preventDefault();
          return;
      }
      
      e.preventDefault();
      setPan(prev => ({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY
      }));
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    
    return () => {
      element.removeEventListener('wheel', handleWheel);
    };
  }, []);

  if (!doc) return <div className="text-white p-4">Loading SceneBuilder...</div>;

  const handleExportConfig = () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(doc, null, 2));
      if (onSave) {
          onSave(JSON.stringify(doc, null, 2));
      } else {
          const downloadAnchorNode = document.createElement('a');
          downloadAnchorNode.setAttribute("href", dataStr);
          downloadAnchorNode.setAttribute("download", "scene_config.json");
          document.body.appendChild(downloadAnchorNode);
          downloadAnchorNode.click();
          downloadAnchorNode.remove();
      }
  };

  const handleStartDailyStream = () => {
      if (!canvasRef) return;
      const stream = canvasRef.captureStream(30);
      if (onStreamStart) {
          onStreamStart(stream);
      } else {
          console.log("Generating MediaStream:", stream);
          alert("MediaStream generated! Check console.");
      }
  };

  const startEditing = (id: string, type: 'scene' | 'layer', currentName: string) => {
    setEditingItem({ id, type, name: currentName });
  };

  const saveEditing = () => {
    if (!editingItem) return;
    if (editingItem.name.trim()) {
        if (editingItem.type === 'scene') {
            updateSceneName({ id: editingItem.id, name: editingItem.name });
        } else {
            updateLayerName({ id: editingItem.id, name: editingItem.name });
        }
    }
    setEditingItem(null);
  };

  const cancelEditing = () => {
      setEditingItem(null);
  };

  // --- Pan Handlers (Mouse Drag) ---

  const handleMouseDownCapture = (e: React.MouseEvent) => {
    if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
    }

    if (isSpacePressed) {
        setIsPanning(true);
        isPanningRef.current = true;
        lastMousePos.current = { x: e.clientX, y: e.clientY };
        e.stopPropagation();
        e.preventDefault();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanningRef.current) {
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;
        setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
        lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    isPanningRef.current = false;
  };

  const handleViewportMouseDown = (e: React.MouseEvent) => {
      if (!isSpacePressed) {
          setSelectedLayer(null);
      }
  };

  const activeScene = doc.scenes.find(s => s.id === activeSceneId);
  const activeLayerIds = activeScene ? activeScene.layerIds : [];

  const cursorClass = isSpacePressed 
    ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') 
    : 'cursor-default';

  return (
    <div className={`flex flex-col h-full bg-neutral-950 text-neutral-200 overflow-hidden font-sans ${className || ''}`}>
      
      {/* Top Bar */}
      <header className="h-14 border-b border-neutral-800 flex items-center justify-between px-4 bg-neutral-900 shrink-0">
        <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white">S</div>
            <span className="font-semibold tracking-wide">SceneBuilder</span>
        </div>
        <div className="flex items-center space-x-4">
            <button 
                onClick={handleExportConfig}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-neutral-800 hover:bg-neutral-700 rounded border border-neutral-700"
            >
                <Download size={14} />
                <span>Save JSON</span>
            </button>
            <button 
                onClick={handleStartDailyStream}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs bg-red-600 hover:bg-red-500 text-white rounded font-medium"
            >
                <Video size={14} />
                <span>Start Stream</span>
            </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left: Scene List */}
        <aside className="w-64 bg-neutral-900 border-r border-neutral-800 flex flex-col shrink-0">
            <div className="p-3 border-b border-neutral-800">
                <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xs font-bold text-neutral-500 uppercase">Scenes</h2>
                    <button 
                        onClick={addScene} 
                        className="p-1 hover:bg-neutral-800 rounded text-neutral-400 hover:text-white transition-colors"
                        title="Add Scene"
                    >
                        <Plus size={14} />
                    </button>
                </div>
                <div className="space-y-1">
                    {scenes.map(scene => {
                        const isEditing = editingItem?.id === scene.id;
                        return isEditing ? (
                            <input
                                key={scene.id}
                                autoFocus
                                className="w-full bg-neutral-800 text-white px-3 py-2 text-sm rounded border border-blue-500 outline-none"
                                value={editingItem.name}
                                onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                                onBlur={saveEditing}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEditing();
                                    if (e.key === 'Escape') cancelEditing();
                                }}
                            />
                        ) : (
                            <button
                                key={scene.id}
                                onClick={() => setActiveSceneId(scene.id)}
                                onDoubleClick={() => startEditing(scene.id, 'scene', scene.name)}
                                className={`w-full text-left px-3 py-2 rounded text-sm truncate ${activeSceneId === scene.id ? 'bg-blue-900/30 text-blue-400 border border-blue-800' : 'hover:bg-neutral-800 text-neutral-300'}`}
                                title="Double click to rename"
                            >
                                {scene.name}
                            </button>
                        );
                    })}
                </div>
            </div>
            
            <div className="p-3 flex-1">
                 <h2 className="text-xs font-bold text-neutral-500 uppercase mb-2">Sources</h2>
                 <SourcePicker />
            </div>
        </aside>

        {/* Center: Canvas Viewport */}
        <section 
            ref={viewportRef}
            tabIndex={-1}
            className={`flex-1 flex flex-col bg-neutral-950 relative p-8 min-w-0 overflow-hidden outline-none ${cursorClass}`}
            onMouseDownCapture={handleMouseDownCapture}
            onMouseDown={handleViewportMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            {/* Canvas Wrapper: Centered and Aspect Ratio Preserved */}
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                {/* The Visual Container */}
                <div 
                    className="relative shadow-2xl border border-neutral-800 flex-shrink-0 origin-center will-change-transform" 
                    style={{ 
                        width: doc.canvas.width, 
                        height: doc.canvas.height, 
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${WORKSPACE_SCALE})` 
                    }}
                >
                    <CanvasRenderer onCanvasReady={setCanvasRef} />
                    
                    {/* Interaction Overlay (HTML) */}
                    <OverlayEditor isPanning={isSpacePressed} />
                </div>
            </div>
            
            {/* Bottom Toolbar */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-neutral-900 border border-neutral-800 rounded-full px-6 py-2 flex space-x-4 shadow-lg z-10 pointer-events-none">
                <span className="text-xs text-neutral-400">{doc.canvas.width}x{doc.canvas.height} @ 30fps</span>
                <span className="text-xs text-neutral-600 border-l border-neutral-800 pl-4">Space+Drag or Touchpad to Pan</span>
                <span className="text-xs text-neutral-600 border-l border-neutral-800 pl-4">Alt+Drag to Crop</span>
            </div>
        </section>

        {/* Right: Layer Properties */}
        <aside className="w-72 bg-neutral-900 border-l border-neutral-800 flex flex-col shrink-0">
            
            {/* Layer List */}
            <div className="flex-1 overflow-y-auto border-b border-neutral-800">
                <div className="p-3 bg-neutral-900 sticky top-0 z-10 border-b border-neutral-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-500 uppercase">Layers</span>
                    <Layers size={14} className="text-neutral-500" />
                </div>
                <div className="p-2 space-y-1">
                    {/* We reverse the list for display so Top layer is at Top of list */}
                    {activeLayerIds.slice().reverse().map(layerId => {
                        const layer = doc.layers[layerId];
                        if(!layer) return null;
                        const isSelected = doc.layers[layerId]?.id === selectedLayerId;
                        const isEditing = editingItem?.id === layerId;
                        
                        return (
                            <div 
                                key={layerId}
                                onClick={() => setSelectedLayer(layerId)}
                                onDoubleClick={() => startEditing(layerId, 'layer', layer.name)}
                                className={`flex items-center px-2 py-2 rounded text-sm cursor-pointer select-none group ${isSelected ? 'bg-blue-600 text-white' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'} ${!layer.visible ? 'opacity-50' : ''}`}
                                title="Double click to rename"
                            >
                                {/* Visibility Toggle */}
                                <button 
                                    onClick={(e) => { e.stopPropagation(); toggleVisibility(layerId); }}
                                    className={`p-1 mr-1 rounded ${layer.visible ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
                                    title={layer.visible ? "Hide Layer" : "Show Layer"}
                                >
                                    {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                                </button>

                                {/* Lock Toggle */}
                                <button 
                                    onClick={(e) => { e.stopPropagation(); toggleLock(layerId); }}
                                    className={`p-1 mr-1 rounded ${layer.locked ? 'text-yellow-400 hover:text-yellow-200' : 'text-neutral-500 hover:text-neutral-300 opacity-0 group-hover:opacity-100'}`}
                                    title={layer.locked ? "Unlock Layer" : "Lock Layer"}
                                >
                                    {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                                </button>

                                {isEditing ? (
                                     <input
                                        autoFocus
                                        className="flex-1 bg-neutral-900 text-white px-1 py-0.5 text-sm rounded outline-none min-w-0"
                                        value={editingItem.name}
                                        onClick={(e) => e.stopPropagation()}
                                        onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                                        onBlur={saveEditing}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') saveEditing();
                                            if (e.key === 'Escape') cancelEditing();
                                        }}
                                    />
                                ) : (
                                    <span className={`truncate flex-1 pl-1 ${layer.locked ? 'italic text-neutral-400' : ''}`}>{layer.name}</span>
                                )}
                                
                                {/* Quick Actions */}
                                {!isEditing && (
                                    <div className={`flex items-center space-x-1 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); reorderLayer({ layerId, direction: 'up' }); }}
                                            className="p-1 hover:bg-black/20 rounded"
                                            title="Move Up"
                                        >
                                            <ChevronUp size={12} />
                                        </button>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); reorderLayer({ layerId, direction: 'down' }); }}
                                            className="p-1 hover:bg-black/20 rounded"
                                            title="Move Down"
                                        >
                                            <ChevronDown size={12} />
                                        </button>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); removeLayer(layerId); }}
                                            className="p-1 hover:bg-red-500/80 rounded text-red-200"
                                            title="Delete Layer"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                    {activeLayerIds.length === 0 && (
                         <div className="text-center py-8 text-neutral-600 text-xs italic">No layers added</div>
                    )}
                </div>
            </div>

            {/* Properties */}
            <div className="h-1/2">
                <PropertiesPanel />
            </div>
        </aside>

      </main>
    </div>
  );
}