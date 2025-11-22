import React, { useEffect, useState } from 'react';
import { Plus, Camera, Monitor, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { useAtom } from 'jotai';
import { addLayerAtom, mediaStreamRegistryAtom } from '../store';
import { SourceType, Layer, Source } from '../types';
import { DEFAULT_TRANSFORM, DEFAULT_CROP } from '../constants';

export const SourcePicker = () => {
  const [, addLayer] = useAtom(addLayerAtom);
  const [registry, setRegistry] = useAtom(mediaStreamRegistryAtom);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [hasPermission, setHasPermission] = useState(false);

  const refreshDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter(d => d.kind === 'videoinput');
      setCameras(videoInputs);
      if (videoInputs.some(d => d.label)) {
        setHasPermission(true);
      }
    } catch (e) {
      console.error("Error enumerating devices", e);
    }
  };

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
    };
  }, []);

  const createLayer = (source: Source) => {
    const layerId = `layer_${Date.now()}`;
    const layer: Layer = {
      id: layerId,
      name: source.name,
      sourceId: source.id,
      type: source.type,
      transform: { ...DEFAULT_TRANSFORM },
      crop: { ...DEFAULT_CROP },
      visible: true,
      locked: false,
    };
    addLayer({ layer, source });
  };

  const handleAddCamera = async (deviceId?: string, label?: string) => {
    try {
      const constraints = deviceId 
        ? { video: { deviceId: { exact: deviceId } }, audio: false }
        : { video: true, audio: false };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      
      // Refresh devices if we didn't have permission before (now we do, so labels will appear)
      if (!hasPermission) {
         await refreshDevices();
      }

      const streamId = `stream_${Date.now()}`;
      const sourceId = `src_cam_${Date.now()}`;
      
      setRegistry(prev => ({ ...prev, [streamId]: stream }));

      const sourceName = label || track.label || `Camera ${cameras.length + 1}`;

      const source: Source = {
        id: sourceId,
        type: SourceType.CAMERA,
        name: sourceName,
        streamId: streamId,
        deviceId: settings.deviceId,
        label: track.label
      };

      createLayer(source);
    } catch (err) {
      console.error("Camera access denied", err);
      alert("Could not access camera");
    }
  };

  const handleAddScreen = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      const streamId = `stream_${Date.now()}`;
      const sourceId = `src_screen_${Date.now()}`;
      
      setRegistry(prev => ({ ...prev, [streamId]: stream }));

      const source: Source = {
        id: sourceId,
        type: SourceType.SCREEN,
        name: 'Screen Share',
        streamId: streamId,
        deviceId: 'screen',
        label: track.label
      };
      createLayer(source);
    } catch (err) {
      console.error("Screen access denied", err);
    }
  };

  const handleAddImage = () => {
      // Mock image for demo
      const sourceId = `src_img_${Date.now()}`;
      const source: Source = {
          id: sourceId,
          type: SourceType.IMAGE,
          name: 'Placeholder Image',
          url: 'https://picsum.photos/800/600'
      };
      createLayer(source);
  };

  return (
    <div className="space-y-4">
      
      {/* Cameras Section */}
      <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[10px] text-neutral-500 font-bold uppercase">Cameras</label>
            <button onClick={refreshDevices} className="text-neutral-600 hover:text-neutral-400">
                <RefreshCw size={10} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1">
            {hasPermission && cameras.length > 0 ? (
                cameras.map((cam, idx) => (
                    <button 
                        key={cam.deviceId} 
                        onClick={() => handleAddCamera(cam.deviceId, cam.label)}
                        className="flex items-center space-x-2 w-full p-2 bg-neutral-800 hover:bg-neutral-700 rounded text-left transition-colors group"
                    >
                        <Camera size={14} className="text-neutral-500 group-hover:text-blue-400" />
                        <span className="text-xs text-neutral-300 truncate flex-1">{cam.label || `Camera ${idx + 1}`}</span>
                        <Plus size={12} className="text-neutral-600 group-hover:text-white opacity-0 group-hover:opacity-100" />
                    </button>
                ))
            ) : (
                <button 
                    onClick={() => handleAddCamera()}
                    className="flex items-center justify-center space-x-2 w-full p-3 bg-blue-900/20 border border-blue-800 hover:bg-blue-900/40 rounded text-blue-400 transition-colors"
                >
                    <Camera size={16} />
                    <span className="text-xs font-medium">Add / Authorize Camera</span>
                </button>
            )}
          </div>
      </div>

      {/* Other Sources */}
      <div>
          <label className="text-[10px] text-neutral-500 font-bold uppercase mb-2 block">Other Sources</label>
          <div className="grid grid-cols-2 gap-2">
            <button 
                onClick={handleAddScreen} 
                className="flex flex-col items-center justify-center p-3 bg-neutral-800 hover:bg-neutral-700 rounded transition-colors text-neutral-400 hover:text-white group"
            >
                <Monitor size={20} className="mb-1 group-hover:text-green-400" />
                <span className="text-[10px]">Screen Share</span>
            </button>
            
            <button 
                onClick={handleAddImage} 
                className="flex flex-col items-center justify-center p-3 bg-neutral-800 hover:bg-neutral-700 rounded transition-colors text-neutral-400 hover:text-white group"
            >
                <ImageIcon size={20} className="mb-1 group-hover:text-purple-400" />
                <span className="text-[10px]">Image</span>
            </button>
          </div>
      </div>

    </div>
  );
};