# Architectural Blueprint & Engineering Plan

## 1. Architectural Overview

The system follows a **unidirectional data flow** pattern using **Jotai** as the atomic state manager. The application is split into three distinct domains:

1.  **State Layer (Jotai Atoms):** The "Single Source of Truth". It holds the Scene Graph (JSON), active selection, and media source registry.
2.  **Rendering Engine (WebGL/PixiJS):** A "dumb" renderer that subscribes to State atoms. It purely reacts to data changes to draw the canvas. It does *not* handle UI logic (clicks, drags) directly; it only renders.
3.  **Editor UI (React + DOM):** Overlay controls (Bounding boxes, Layer lists, Property panels) that sit *on top* of the Canvas. This ensures the UI is accessible and crisp (HTML/CSS) while the video processing is performant (WebGL).

### Component Tree

```text
<App>
  <StateProvider>
    <Layout>
      <Sidebar>
        <SceneList />
        <SourceLibrary />
      </Sidebar>

      <ViewportArea>
        <!-- The WebGL Canvas -->
        <SceneRenderer /> 
        
        <!-- HTML Overlay for interactions -->
        <EditorOverlay>
          <GizmoLayer /> (Handles, Selection Box)
          <GridGuides />
        </EditorOverlay>
      </ViewportArea>

      <RightPanel>
        <LayerList />
        <PropertiesPanel />
      </RightPanel>
    </Layout>
  </StateProvider>
</App>
```

## 2. Data Models & JSON Schema

We use a normalized structure to allow easy reordering and referencing.

### Schema Proposal (v1)

```json
{
  "version": "1.0.0",
  "meta": {
    "name": "My Stream Setup",
    "canvas": { "width": 1920, "height": 1080, "fps": 30 }
  },
  "scenes": [
    {
      "id": "scene_start",
      "name": "Starting Soon",
      "layerIds": ["layer_bg", "layer_text"]
    }
  ],
  "layers": {
    "layer_bg": {
      "id": "layer_bg",
      "type": "image",
      "sourceId": "src_asset_1",
      "transform": {
        "x": 0, "y": 0, "width": 1920, "height": 1080, "rotation": 0, "scaleX": 1, "scaleY": 1
      },
      "crop": { "top": 0, "bottom": 0, "left": 0, "right": 0 },
      "visible": true,
      "locked": false,
      "opacity": 1
    }
  },
  "sources": {
    "src_asset_1": {
      "id": "src_asset_1",
      "type": "local_image",
      "url": "https://..."
    },
    "src_cam_1": {
      "id": "src_cam_1",
      "type": "media_stream",
      "deviceId": "xyz-123"
    }
  }
}
```

## 3. Rendering Strategy (PixiJS)

*   **Engine:** PixiJS (WebGL 2).
*   **Compositing:** Each Layer is a `PIXI.Container`.
*   **Cropping:** Implemented via `PIXI.Mask`. A `PIXI.Graphics` rect is drawn based on crop properties and applied as a mask to the content sprite.
*   **Sub-region Sharing:** For window sharing, the full stream is loaded as a Texture. The `Texture.frame` or UVs are adjusted to "zoom in" on the specific region, effectively implementing high-performance hardware cropping.
*   **Optimization:**
    *   `PIXI.Ticker` drives the render loop.
    *   Use `willReadFrequently` on 2D canvas fallbacks (though we prefer WebGL).
    *   VideoTextures are cached by Source ID.

## 4. Media Stream Output

To stream to Daily.co:
1.  Get the `<canvas>` DOM element.
2.  Call `const stream = canvas.captureStream(30)`.
3.  This stream is passed to Daily's `call.startCamera({ videoSource: stream.getVideoTracks()[0] })`.

## 5. Roadmap

### Phase 1: Core Foundation (Current)
*   [x] State architecture setup (Jotai).
*   [x] WebGL Renderer implementation (PixiJS).
*   [x] Basic Layer transforms (Move, Resize).
*   [x] JSON Save/Load.
*   [x] MediaStream ingestion (Camera).

### Phase 2: Advanced Media
*   [ ] Screen Share with Region Cropping (UI implementation).
*   [ ] Audio Mixing (Web Audio API to merge track audio).
*   [ ] Z-Index Reordering.

### Phase 3: Production Polish
*   [ ] Undo/Redo History stack.
*   [ ] Snap-to-grid and Snap-to-edge.
*   [ ] Performance profiling for 4k textures.

### Phase 4: Deployment
*   [ ] Bundle as npm package (`rollup` / `vite build lib`).
*   [ ] Daily.co integration examples.

## 6. Library Recommendations
*   **PixiJS:** Best-in-class 2D WebGL renderer.
*   **Jotai:** Atomic state management.
*   **Lucide React:** Icons.
*   **Use-Gesture:** For complex drag/drop interactions (if not custom).
*   **UUID:** Unique ID generation.
