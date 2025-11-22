import { Source, SourceType } from '../types';

// Singleton service to manage DOM Elements (Video/Image) for the Canvas Renderer
// This ensures we don't create new Video elements on every render frame

class RendererService {
  private videoElements: Map<string, HTMLVideoElement> = new Map();
  private imageElements: Map<string, HTMLImageElement> = new Map();

  /**
   * Retrieves the raw DOM element (Video or Image) for a given source.
   * Handles lifecycle of HTMLVideoElements for MediaStreams.
   */
  public getSourceElement(source: Source, stream?: MediaStream): CanvasImageSource | null {
    
    // 1. Handle Video/Camera/Screen Sources
    if (source.type === SourceType.CAMERA || source.type === SourceType.SCREEN) {
      if (!stream) {
        return null;
      }
      
      let video = this.videoElements.get(source.id);
      if (!video) {
        video = document.createElement('video');
        video.autoplay = true;
        video.muted = true; // Important to prevent audio feedback
        video.playsInline = true;
        // Important for performance in some browsers
        video.style.display = 'none'; 
        this.videoElements.set(source.id, video);
      }
      
      if (video.srcObject !== stream) {
        video.srcObject = stream;
        video.play().catch(e => console.error("Video play failed", e));
      }

      // Only return if video is ready to play
      if (video.readyState < 2) return null; // HAVE_CURRENT_DATA

      return video;
    } 
    
    // 2. Handle Static Images
    else if (source.type === SourceType.IMAGE && source.url) {
      let img = this.imageElements.get(source.id);
      if (!img) {
        img = new Image();
        img.crossOrigin = "anonymous"; // Enable CORS for canvas export
        img.src = source.url;
        this.imageElements.set(source.id, img);
      }
      
      if (!img.complete || img.naturalWidth === 0) return null;
      
      return img;
    }

    return null;
  }

  /**
   * Cleanup resources for a source
   */
  public releaseSource(sourceId: string) {
    const video = this.videoElements.get(sourceId);
    if (video) {
        video.pause();
        video.srcObject = null;
        video.remove();
        this.videoElements.delete(sourceId);
    }
    
    const img = this.imageElements.get(sourceId);
    if (img) {
        img.remove();
        this.imageElements.delete(sourceId);
    }
  }
}

export const rendererService = new RendererService();