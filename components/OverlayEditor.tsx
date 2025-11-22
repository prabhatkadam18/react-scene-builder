import React, { useRef, useEffect, useState } from 'react';
import { useAtom } from 'jotai';
import { documentAtom, selectedLayerIdAtom, updateLayerTransformAtom, updateLayerCropAtom, updateLayerTransformAndCropAtom, snapshotAtom, activeSceneIdAtom } from '../store';
import { WORKSPACE_SCALE } from '../constants';
import { Transform, Crop } from '../types';

type HandleType = 'nw' | 'ne' | 'sw' | 'se';
type DragMode = 'move' | 'resize' | 'none';

interface DragState {
  mode: DragMode;
  handle?: HandleType;
  startX: number;
  startY: number;
  initialTransform: Transform;
  initialCrop: Crop;
}

// Helper to rotate a point around a center
const rotatePoint = (x: number, y: number, cx: number, cy: number, angleDeg: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = x - cx;
    const dy = y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    };
};

interface OverlayEditorProps {
  isPanning?: boolean;
}

export const OverlayEditor: React.FC<OverlayEditorProps> = ({ isPanning }) => {
  const [doc] = useAtom(documentAtom);
  const [selectedId, setSelectedId] = useAtom(selectedLayerIdAtom);
  const [, updateTransform] = useAtom(updateLayerTransformAtom);
  const [, updateCrop] = useAtom(updateLayerCropAtom);
  const [, updateTransformAndCrop] = useAtom(updateLayerTransformAndCropAtom);
  const [, snapshot] = useAtom(snapshotAtom);
  
  // Visual Guides State
  const [guides, setGuides] = useState<{x?: number, y?: number}>({});

  const dragState = useRef<DragState | null>(null);

  // Snap threshold in pixels (unscaled)
  const SNAP_THRESHOLD = 10;

  const handleMouseDown = (e: React.MouseEvent, layerId: string, mode: DragMode, handle?: HandleType) => {
    if (isPanning) return;
    
    e.stopPropagation();
    e.preventDefault();
    
    const layer = doc.layers[layerId];
    if (!layer) return;
    if (layer.locked) return; // Extra safety, though pointer-events-none should handle it

    // Save history before starting interaction
    snapshot();

    setSelectedId(layerId);
    
    dragState.current = {
      mode,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      initialTransform: { ...layer.transform },
      initialCrop: { ...layer.crop }
    };
  };

  const calculateSnap = (val: number, anchors: number[]) => {
    for (const anchor of anchors) {
      if (Math.abs(val - anchor) < SNAP_THRESHOLD) {
        return anchor;
      }
    }
    return null;
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!dragState.current || !selectedId) return;

    const { startX, startY, initialTransform, initialCrop, mode, handle } = dragState.current;
    
    // Calculate raw delta divided by scale
    const rawDx = (e.clientX - startX) / WORKSPACE_SCALE;
    const rawDy = (e.clientY - startY) / WORKSPACE_SCALE;

    const rotation = initialTransform.rotation;
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    if (mode === 'move') {
      let newX = initialTransform.x + rawDx;
      let newY = initialTransform.y + rawDy;
      
      // Snapping Logic
      const centerX = initialTransform.width / 2;
      const centerY = initialTransform.height / 2;
      
      const midX = newX + centerX;
      const midY = newY + centerY;

      const canvasW = doc.canvas.width;
      const canvasH = doc.canvas.height;

      // Horizontal Snaps
      let snapXLine: number | undefined = undefined;
      
      // Snap Center
      const snappedMidX = calculateSnap(midX, [canvasW / 2]);
      if (snappedMidX !== null) {
         newX = snappedMidX - centerX;
         snapXLine = snappedMidX;
      } else {
         // Snap Edges
         const snappedLeft = calculateSnap(newX, [0, canvasW]);
         if (snappedLeft !== null) { newX = snappedLeft; snapXLine = snappedLeft; }
         
         const snappedRight = calculateSnap(newX + initialTransform.width, [0, canvasW]);
         if (snappedRight !== null) { newX = snappedRight - initialTransform.width; snapXLine = snappedRight; }
      }

      // Vertical Snaps
      let snapYLine: number | undefined = undefined;
      
      const snappedMidY = calculateSnap(midY, [canvasH / 2]);
      if (snappedMidY !== null) {
         newY = snappedMidY - centerY;
         snapYLine = snappedMidY;
      } else {
         const snappedTop = calculateSnap(newY, [0, canvasH]);
         if (snappedTop !== null) { newY = snappedTop; snapYLine = snappedTop; }
         
         const snappedBottom = calculateSnap(newY + initialTransform.height, [0, canvasH]);
         if (snappedBottom !== null) { newY = snappedBottom - initialTransform.height; snapYLine = snappedBottom; }
      }

      setGuides({ x: snapXLine, y: snapYLine });

      updateTransform({
        id: selectedId,
        transform: { x: newX, y: newY }
      });
    } 
    else if (mode === 'resize' && handle) {
      // Local Delta: How much we moved along the object's Width (local X) and Height (local Y)
      const localDx = rawDx * cos + rawDy * sin;
      const localDy = rawDy * cos - rawDx * sin;

      const isCropMode = e.altKey; // Alt/Option key for Crop
      
      if (isCropMode) {
        // --- CROP MODE ---
        let newCrop = { ...initialCrop };

        if (handle.includes('e')) newCrop.right = Math.max(0, initialCrop.right - localDx);
        if (handle.includes('w')) newCrop.left = Math.max(0, initialCrop.left + localDx);
        if (handle.includes('s')) newCrop.bottom = Math.max(0, initialCrop.bottom - localDy);
        if (handle.includes('n')) newCrop.top = Math.max(0, initialCrop.top + localDy);

        if (newCrop.left + newCrop.right >= initialTransform.width - 10) return; 
        if (newCrop.top + newCrop.bottom >= initialTransform.height - 10) return;

        updateCrop({ id: selectedId, crop: newCrop });
      } 
      else {
        // --- RESIZE MODE ---
        
        // 1. Calculate New Dimensions
        let newW = initialTransform.width;
        let newH = initialTransform.height;
        
        if (handle.includes('e')) newW += localDx;
        if (handle.includes('w')) newW -= localDx;
        if (handle.includes('s')) newH += localDy;
        if (handle.includes('n')) newH -= localDy;

        // Aspect Ratio Locking
        const isFreeTransform = e.metaKey || e.ctrlKey;
        const isCorner = handle.length === 2; 

        if (!isFreeTransform && isCorner) {
          const aspectRatio = initialTransform.width / initialTransform.height;
          if (newW < 10) newW = 10;
          const targetH = newW / aspectRatio;
          newH = targetH;
        }

        if (newW < 10) newW = 10;
        if (newH < 10) newH = 10;

        // 2. Calculate New Position to Anchor Opposite Corner
        // Determine Anchor Point in Local Unrotated Space
        const isWest = handle.includes('w');
        const isEast = handle.includes('e');
        const isNorth = handle.includes('n');
        const isSouth = handle.includes('s');

        // Local anchor is the opposite side of the drag
        const axOld = isWest ? initialTransform.width : (isEast ? 0 : initialTransform.width / 2);
        const ayOld = isNorth ? initialTransform.height : (isSouth ? 0 : initialTransform.height / 2);

        // For new dimensions, the relative anchor position must scale (e.g., if anchor was 100% width, it is now 100% new width)
        const axNew = isWest ? newW : (isEast ? 0 : newW / 2);
        const ayNew = isNorth ? newH : (isSouth ? 0 : newH / 2);

        // Calculate where the Anchor Point IS currently in World Space
        const oldCenter = {
             x: initialTransform.x + initialTransform.width / 2,
             y: initialTransform.y + initialTransform.height / 2
        };
        
        // Anchor World = CenterOld + Rotate(AnchorLocal - SizeOld/2)
        const anchorWorld = rotatePoint(
            oldCenter.x + (axOld - initialTransform.width / 2),
            oldCenter.y + (ayOld - initialTransform.height / 2),
            oldCenter.x,
            oldCenter.y,
            rotation
        );

        // Calculate where the New Center MUST BE for the Anchor Point to stay at AnchorWorld
        // AnchorWorld = NewCenter + Rotate(AnchorNewLocal - NewSize/2)
        // => NewCenter = AnchorWorld - Rotate(AnchorNewLocal - NewSize/2)
        
        // Vector from NewCenter to Anchor (Rotated)
        const vecAnchorFromCenterNew = rotatePoint(
            axNew - newW / 2,
            ayNew - newH / 2,
            0, 0, 
            rotation
        );

        const newCenterX = anchorWorld.x - vecAnchorFromCenterNew.x;
        const newCenterY = anchorWorld.y - vecAnchorFromCenterNew.y;

        // Derive New Top-Left (x,y) from New Center
        const newX = newCenterX - newW / 2;
        const newY = newCenterY - newH / 2;

        // Scale Crop
        const scaleX = newW / initialTransform.width;
        const scaleY = newH / initialTransform.height;
        const newCrop = {
            left: initialCrop.left * scaleX,
            right: initialCrop.right * scaleX,
            top: initialCrop.top * scaleY,
            bottom: initialCrop.bottom * scaleY
        };

        setGuides({});
        
        updateTransformAndCrop({
          id: selectedId,
          transform: { x: newX, y: newY, width: newW, height: newH },
          crop: newCrop
        });
      }
    }
  };

  const handleMouseUp = () => {
    dragState.current = null;
    setGuides({});
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [selectedId, doc]);

  return (
    <EditorContent doc={doc} selectedId={selectedId} handleMouseDown={handleMouseDown} guides={guides} />
  );
};

const EditorContent = ({ doc, selectedId, handleMouseDown, guides }: any) => {
    const [activeSceneId] = useAtom(activeSceneIdAtom);
    const activeScene = doc.scenes.find((s: any) => s.id === activeSceneId);

    if (!activeScene) return null;

    return (
        <div 
        className="absolute inset-0 pointer-events-none overflow-hidden select-none" 
        style={{ width: doc.canvas.width, height: doc.canvas.height }}
      >
        {/* Snap Guides */}
        {guides.x !== undefined && (
            <div className="absolute top-0 bottom-0 border-l border-red-500 border-dashed z-50" style={{ left: guides.x }} />
        )}
        {guides.y !== undefined && (
            <div className="absolute left-0 right-0 border-t border-red-500 border-dashed z-50" style={{ top: guides.y }} />
        )}
  
        {activeScene.layerIds.map((layerId: string) => {
          const layer = doc.layers[layerId];
          const isSelected = selectedId === layerId;
  
          if (!layer) return null;
          if (!layer.visible) return null;

          // --- CALCULATE VISUAL BOX (Center Rotation) ---
          
          const w = layer.transform.width;
          const h = layer.transform.height;
          const r = layer.transform.rotation;
          
          const cl = layer.crop.left;
          const ct = layer.crop.top;
          const cr = layer.crop.right;
          const cb = layer.crop.bottom;
          
          const visW = w - cl - cr;
          const visH = h - ct - cb;
          
          if (visW <= 0 || visH <= 0) return null;

          // 1. Layer Center in World Space
          const cx = layer.transform.x + w / 2;
          const cy = layer.transform.y + h / 2;

          // 2. Find the Visual Center relative to the Layer Center (Unrotated)
          // Visual Box Top-Left relative to Layer Top-Left is (cl, ct)
          // Visual Box Center relative to Layer Top-Left is (cl + visW/2, ct + visH/2)
          // Visual Box Center relative to Layer Center is:
          const localVisCx = (cl + visW / 2) - w / 2;
          const localVisCy = (ct + visH / 2) - h / 2;

          // 3. Rotate this relative vector to find Visual Center in World Space
          const rotatedOffset = rotatePoint(localVisCx, localVisCy, 0, 0, r);
          
          const visCenterX = cx + rotatedOffset.x;
          const visCenterY = cy + rotatedOffset.y;

          // 4. Position DIV such that its center is at (visCenterX, visCenterY)
          // Since transform-origin will be 'center', we simply position top/left
          const divLeft = visCenterX - visW / 2;
          const divTop = visCenterY - visH / 2;

          const isLocked = layer.locked;
  
          return (
            <div
              key={layerId}
              onMouseDown={(e) => !isLocked && handleMouseDown(e, layerId, 'move')}
              className={`absolute group ${isSelected ? 'z-40' : 'z-auto'} ${isLocked ? 'pointer-events-none' : 'pointer-events-auto'}`}
              style={{
                left: divLeft,
                top: divTop,
                width: visW,
                height: visH,
                transform: `rotate(${r}deg)`,
                transformOrigin: 'center', 
                cursor: isLocked ? 'default' : 'move'
              }}
            >
              {/* Selection Outline */}
              <div className={`w-full h-full border-2 transition-colors box-border ${isSelected ? 'border-blue-500' : 'border-transparent group-hover:border-blue-500/50'}`}>
                
                {/* Resize Handles (Only if not locked) */}
                {isSelected && !isLocked && (
                  <>
                    {/* NW */}
                    <div onMouseDown={(e) => handleMouseDown(e, layerId, 'resize', 'nw')} className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-nw-resize z-50 hover:scale-125 transition-transform" />
                    {/* NE */}
                    <div onMouseDown={(e) => handleMouseDown(e, layerId, 'resize', 'ne')} className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-ne-resize z-50 hover:scale-125 transition-transform" />
                    {/* SW */}
                    <div onMouseDown={(e) => handleMouseDown(e, layerId, 'resize', 'sw')} className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-sw-resize z-50 hover:scale-125 transition-transform" />
                    {/* SE */}
                    <div onMouseDown={(e) => handleMouseDown(e, layerId, 'resize', 'se')} className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-se-resize z-50 hover:scale-125 transition-transform" />
                  </>
                )}
              </div>
              
              {/* Label */}
              {isSelected && (
                  <div className="absolute -top-6 left-0 bg-blue-500 text-white text-[10px] px-1.5 py-0.5 rounded font-bold shadow-sm whitespace-nowrap flex flex-col items-start">
                      <div className="flex items-center space-x-1">
                          {isLocked && <span>🔒</span>}
                          <span>{layer.name}</span>
                      </div>
                      <span className="font-normal opacity-80">{Math.round(visW)}x{Math.round(visH)} { (cl > 0 || cr > 0 || ct > 0 || cb > 0) ? '(Cropped)' : ''}</span>
                  </div>
              )}
            </div>
          );
        })}
      </div>
    );
}