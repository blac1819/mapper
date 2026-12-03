# Property Mapper - AI Overhead Property Mapping

A Vue 3 + OpenLayers web application for creating overhead maps of residential properties with AI-assisted segmentation (SAM).

## Features

1. **Map Providers** - Switch between satellite imagery providers (Esri, Google, Bing, OSM)
2. **Manual Drawing** - Draw feature boundaries by clicking points on the map
3. **SAM Segmentation** - Click to segment features using Meta's Segment Anything Model (fallback implementation included)
4. **Feature Types** - Driveway, Roof, Lawn, Planting Bed, Walkway, Tree Canopy, Patio, Pool, Fence, Other
5. **Property Bounds** - Define the property boundary for reference
6. **GeoJSON Export** - Export all features as GeoJSON for use in CAD/GIS software
7. **Project Save/Load** - Save and load projects as JSON

## Workflow

1. Select a map provider (satellite recommended)
2. Navigate to your property
3. Optionally set property bounds (Use Current View or Draw)
4. Choose a tool:
   - **Select (V)** - Click features to edit, drag vertices to adjust
   - **Draw (P)** - Click to add vertices, click first point to close
   - **SAM Segment (S)** - Click on a feature to auto-segment (fallback mode)
5. Assign labels (driveway, roof, lawn, bed, walk, tree, etc.)
6. Adjust boundaries as needed
7. Export as GeoJSON for landscape design software

## Development

```bash
cd ~/verdroid-work/property-mapper
npm install
npm run dev
```

## Build

```bash
npm run build
# Output in dist/
```

## Tech Stack

- **Vue 3** - Reactive UI framework
- **OpenLayers 9** - Map rendering and interaction
- **Pinia** - State management
- **Vite** - Build tool
- **ES Modules** - Modern JavaScript

## SAM Integration

The current implementation includes a fallback segmentation mode. For production SAM integration:

1. Download a WASM/ONNX build of SAM (MobileSAM recommended for web)
2. Replace `samStore.js` `initializeSAM()` and `segmentAtPoint()` methods
3. Use `ort` (ONNX Runtime Web) or a WASM module for inference

## File Structure

```
src/
├── main.js              # App entry
├── App.vue              # Main component
├── style.css            # Global styles
├── stores/
│   ├── propertyStore.js # Features, bounds, project data
│   ├── mapStore.js      # OpenLayers map, layers, interactions
│   └── samStore.js      # SAM segmentation logic
└── components/
    ├── MapView.vue      # Map container
    ├── Sidebar.vue      # Tools, feature list, providers
    ├── FeatureEditor.vue # Feature property editor
    └── PropertyBounds.vue # Property bounds panel
```

## Keyboard Shortcuts

- `V` - Select tool
- `P` - Draw tool  
- `S` - SAM Segment tool
- `B` - Toggle property bounds panel
- `Escape` - Cancel drawing/clear preview
- `Delete` - Delete selected feature

## License

MIT