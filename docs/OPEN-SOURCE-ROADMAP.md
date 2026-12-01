# NIKO Reality — open-source upgrade matrix

Implemented in this revision:
- Three.js (MIT), existing renderer, no parallel game engine. Meshoptimizer decoder already bundled in Three.js now used for standalone compressed stadium GLB assets. Avatar decoder already present.
- HLS.js (Apache-2.0), existing pinned 1.6.13 browser integration: lower buffer budget and viewport adaptive bitrate.
- Existing IGN/NASA map: two-finger pinch zoom and asynchronous image decoding; no additional imagery provider or secret key.
- Shared render budget: finite-input guard and pixel cap. Vehicle input recovery for invalid state.
- Stadium touch surface: projection diagnostic independent of browser CSS matrix serialization; explicit fallback remains.

Candidates, not integrated:
- https://github.com/protomaps/PMTiles and https://github.com/maplibre/maplibre-gl-js — offline/static vector data, requires licensed regional archive or funded hosting. Do not bulk-download public tiles.
- https://github.com/dimforge/rapier — optional WASM collision/vehicle solver; requires migration and performance/collision benchmarks.
- https://github.com/colmap/colmap and https://github.com/isl-org/Open3D — offline desktop reconstruction/export to measured OBJ/PLY; not a mobile real-time promise.
- https://github.com/zeux/meshoptimizer — offline geometry optimization pipeline; decoder integration is not automatic asset recompression.
- https://github.com/video-dev/hls.js — authorized HLS with CORS; no extraction of TikTok live credentials or player frames.

Licensing: upstream code licences and asset licences are separate. No new external 3D assets copied. Existing imagery attribution remains mandatory.

## Visual realism
- Garage: Three.js RoomEnvironment (MIT), prefiltered studio reflections generated once per garage instance with PMREM; existing sky map as fallback. Contact shadow below the vehicle, no extra shadow render pass.
- Rave: directional stage fill, reduced uniform ambient light and fine procedural pavement. Not a photographed stadium texture.
- Real asset sources for next iteration: https://polyhaven.com (CC0) and https://ambientcg.com (CC0). Existing photographic PBR pipeline retained. Actual facade reconstruction requires licensed georeferenced imagery, calibrated poses and mesh generation; procedural buildings are not exact replicas.
