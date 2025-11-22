import React, { useEffect, useRef } from 'react';
import { useAtomValue } from 'jotai';
import { documentAtom, activeSceneIdAtom, mediaStreamRegistryAtom } from '../store';
import { rendererService } from '../services/renderer';

interface CanvasRendererProps {
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

export const CanvasRenderer: React.FC<CanvasRendererProps> = ({ onCanvasReady }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const doc = useAtomValue(documentAtom);
  const activeSceneId = useAtomValue(activeSceneIdAtom);
  const mediaRegistry = useAtomValue(mediaStreamRegistryAtom);

  // Refs for render loop to access latest state without triggering re-renders of the component
  const stateRef = useRef({ doc, activeSceneId, mediaRegistry });
  useEffect(() => {
    stateRef.current = { doc, activeSceneId, mediaRegistry };
  }, [doc, activeSceneId, mediaRegistry]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false }); // Alpha false for performance if bg is opaque
    if (!ctx) return;

    if (onCanvasReady) {
      onCanvasReady(canvas);
    }

    let animationFrameId: number;

    const render = () => {
      const { doc, activeSceneId, mediaRegistry } = stateRef.current;
      
      // 1. Clear Canvas
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const activeScene = doc.scenes.find(s => s.id === activeSceneId);
      if (!activeScene) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      // 2. Render Layers (Bottom to Top)
      activeScene.layerIds.forEach(layerId => {
        const layer = doc.layers[layerId];
        const source = doc.sources[layer.sourceId];
        if (!layer || !source || !layer.visible) return;

        const stream = source.streamId ? mediaRegistry[source.streamId] : undefined;
        const element = rendererService.getSourceElement(source, stream);

        if (element) {
          ctx.save();

          // A. Transform
          // Calculate Center
          const cx = layer.transform.x + layer.transform.width / 2;
          const cy = layer.transform.y + layer.transform.height / 2;

          // Translate to Center
          ctx.translate(cx, cy);
          
          // Rotate around Center
          ctx.rotate((layer.transform.rotation * Math.PI) / 180);
          
          // Translate back to draw origin (Top-Left relative to center is -w/2, -h/2)
          ctx.translate(-layer.transform.width / 2, -layer.transform.height / 2);
          
          // Opacity
          ctx.globalAlpha = layer.transform.opacity;

          // B. Crop (Masking)
          const contentW = layer.transform.width;
          const contentH = layer.transform.height;

          const cropL = layer.crop.left;
          const cropT = layer.crop.top;
          const cropR = layer.crop.right;
          const cropB = layer.crop.bottom;

          ctx.beginPath();
          ctx.rect(
             cropL, 
             cropT, 
             Math.max(0, contentW - cropL - cropR), 
             Math.max(0, contentH - cropT - cropB)
          );
          ctx.clip();

          // C. Draw
          ctx.drawImage(element, 0, 0, contentW, contentH);

          ctx.restore();
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    // Start Loop
    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []); // Effect runs once on mount, loop handles state updates via ref

  // Handle Canvas Resizing
  useEffect(() => {
    if (canvasRef.current) {
        // Set internal resolution
        canvasRef.current.width = doc.canvas.width;
        canvasRef.current.height = doc.canvas.height;
    }
  }, [doc.canvas.width, doc.canvas.height]);

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center bg-neutral-900 shadow-xl overflow-hidden relative">
       <canvas 
         ref={canvasRef}
         style={{ 
           width: doc.canvas.width, 
           height: doc.canvas.height,
           maxWidth: '100%',
           maxHeight: '100%',
           objectFit: 'contain'
         }}
         className="block"
       />
    </div>
  );
};