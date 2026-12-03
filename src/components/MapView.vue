<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useMapStore } from '../stores/mapStore'

const props = defineProps({
  activeTool: String,
  selectedProvider: String,
  propertyBounds: Object,
  features: Array,
  selectedFeatureId: String,
  samPreview: Object
})

const emit = defineEvents(['map-click', 'feature-created', 'feature-updated', 'bounds-changed'])

const mapStore = useMapStore()
const mapContainer = ref(null)
let initialized = false

onMounted(async () => {
  await nextTick()
  if (mapContainer.value && !initialized) {
    initialized = true
    // Map is initialized in store.init() which is called from App.vue
    // We just need to ensure the target exists
    watch(mapStore, () => {}, { deep: true })
    
    // Sync initial data
    if (props.features.length > 0) {
      mapStore.setFeatures(props.features)
    }
    if (props.propertyBounds) {
      mapStore.setPropertyBounds(props.propertyBounds)
    }
    if (props.samPreview) {
      mapStore.addSAMPreview(props.samPreview.coordinates, props.samPreview.color)
    }
  }
})

onUnmounted(() => {
  // Cleanup handled by store
})

// Watch for prop changes
watch(() => props.activeTool, (tool) => {
  mapStore.setTool(tool)
})

watch(() => props.selectedProvider, (provider) => {
  mapStore.setProvider(provider)
})

watch(() => props.features, (features) => {
  mapStore.setFeatures(features)
}, { deep: true })

watch(() => props.propertyBounds, (bounds) => {
  mapStore.setPropertyBounds(bounds)
}, { deep: true })

watch(() => props.selectedFeatureId, (id) => {
  mapStore.selectFeature(id)
})

watch(() => props.samPreview, (preview) => {
  if (preview) {
    mapStore.addSAMPreview(preview.coordinates, preview.color)
  } else {
    mapStore.clearSAMPreview()
  }
}, { deep: true })

// Listen for map events
let clickHandler = null
let featureDrawnHandler = null
let featureModifiedHandler = null
let boundsChangedHandler = null

function setupEventListeners() {
  if (!mapStore.map) return
  
  clickHandler = (e) => {
    const coord = e.coordinate
    const lonLat = mapStore.map.getView().getProjection().getCode() === 'EPSG:3857' 
      ? mapStore.map.getView().getProjection().getPointResolution(1) 
      : null
    // Convert to lon/lat
    const ol = await import('ol/proj')
    const lonLatCoord = ol.toLonLat(coord)
    emit('map-click', { coordinate: lonLatCoord, pixel: e.pixel })
  }
  
  featureDrawnHandler = (e) => {
    emit('feature-created', e.coordinates)
  }
  
  featureModifiedHandler = (e) => {
    const feature = e.feature
    const coords = feature.getGeometry().getCoordinates()[0]
    const ol = await import('ol/proj')
    const lonLatCoords = coords.map(c => ol.toLonLat(c))
    emit('feature-updated', { 
      id: feature.get('id'), 
      coordinates: lonLatCoords,
      color: feature.get('color'),
      name: feature.get('name'),
      type: feature.get('type')
    })
  }
  
  mapStore.map.on('click', clickHandler)
  mapStore.map.on('feature-drawn', featureDrawnHandler)
  mapStore.map.on('feature-modified', featureModifiedHandler)
}

function cleanupEventListeners() {
  if (!mapStore.map) return
  if (clickHandler) mapStore.map.un('click', clickHandler)
  if (featureDrawnHandler) mapStore.map.un('feature-drawn', featureDrawnHandler)
  if (featureModifiedHandler) mapStore.map.un('feature-modified', featureModifiedHandler)
}

// Re-setup when map is ready
watch(() => mapStore.map, (map) => {
  if (map) {
    cleanupEventListeners()
    setupEventListeners()
  }
})

// Handle bounds drawing (for property bounds)
function enableBoundsDrawing() {
  // This would add a draw interaction for property bounds
  // Implementation would be similar to feature drawing
}

function disableBoundsDrawing() {
  // Remove bounds draw interaction
}
</script>

<template>
  <div ref="mapContainer" id="map" class="map-container"></div>
</template>

<style scoped>
.map-container {
  width: 100%;
  height: 100%;
}
</style>