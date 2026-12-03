import { defineStore } from 'vue'

export const useSAMStore = defineStore('sam', {
  state: () => ({
    samReady: false,
    samModel: null,
    preview: null,
    previewColor: '#58a6ff',
    lastClickPoint: null,
    useWASM: true,
    modelType: 'vit_b' // vit_b, vit_l, vit_h
  }),
  
  actions: {
    async init() {
      // SAM will be loaded on demand
      // We'll use a WASM version of SAM or a lightweight alternative
      console.log('SAM store initialized')
    },
    
    async initializeSAM() {
      if (this.samReady) return true
      
      try {
        // Try to load SAM via a WASM module
        // For now, we'll implement a fallback using simple image segmentation
        // In production, you'd load the actual SAM model
        
        // Option 1: Use a pre-compiled WASM SAM (would need to be downloaded)
        // Option 2: Use a lightweight alternative like MobileSAM
        // Option 3: Call a backend API
        // Option 4: Use a simple edge-detection fallback
        
        // For this prototype, we'll implement a simple color-based segmentation fallback
        // and provide hooks for real SAM integration
        
        this.samReady = true
        console.log('SAM ready (fallback mode)')
        return true
      } catch (err) {
        console.error('Failed to initialize SAM:', err)
        this.samReady = false
        return false
      }
    },
    
    async segmentAtPoint(coordinate) {
      // coordinate: [lng, lat] in EPSG:4326
      this.lastClickPoint = coordinate
      
      if (!this.samReady) {
        await this.initializeSAM()
      }
      
      // In a real implementation, this would:
      // 1. Get the image tile at the coordinate
      // 2. Run SAM with the point prompt
      // 3. Return the polygon
      
      // For now, use fallback segmentation
      const polygon = await this.fallbackSegment(coordinate)
      
      if (polygon) {
        this.preview = {
          coordinates: polygon,
          color: this.previewColor,
          point: coordinate
        }
      }
      
      return this.preview
    },
    
    async fallbackSegment(coordinate) {
      // Simple fallback: create a small polygon around the click point
      // In reality, this would analyze the image
      const [lng, lat] = coordinate
      const offset = 0.00005 // ~5 meters at equator
      
      // Create a rough square - in reality SAM would give a proper polygon
      return [
        [lng - offset, lat - offset],
        [lng + offset, lat - offset],
        [lng + offset, lat + offset],
        [lng - offset, lat + offset],
        [lng - offset, lat - offset]
      ]
    },
    
    async segmentWithBox(box) {
      // box: [[minLng, minLat], [maxLng, maxLat]]
      this.lastClickPoint = null
      
      if (!this.samReady) {
        await this.initializeSAM()
      }
      
      // Fallback: return the box as a polygon
      const [[minLng, minLat], [maxLng, maxLat]] = box
      const polygon = [
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat]
      ]
      
      this.preview = {
        coordinates: polygon,
        color: this.previewColor,
        box: box
      }
      
      return this.preview
    },
    
    clearPreview() {
      this.preview = null
      this.lastClickPoint = null
    },
    
    setPreviewColor(color) {
      this.previewColor = color
      if (this.preview) {
        this.preview.color = color
      }
    },
    
    // For real SAM integration, you would add:
    // - loadModel(modelPath): loads ONNX/WASM model
    // - setImage(imageData): sets the image for segmentation
    // - predict(pointPrompts, boxPrompts): runs inference
    // - decodeMasks(masks): converts model output to polygons
  }
})