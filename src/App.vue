<script setup>
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue'
import MapView from './components/MapView.vue'
import Sidebar from './components/Sidebar.vue'
import FeatureEditor from './components/FeatureEditor.vue'
import PropertyBounds from './components/PropertyBounds.vue'
import { usePropertyStore } from './stores/propertyStore'
import { useMapStore } from './stores/mapStore'
import { useSAMStore } from './stores/samStore'

const propertyStore = usePropertyStore()
const mapStore = useMapStore()
const samStore = useSAMStore()

const sidebarWidth = ref(320)
const showFeatureEditor = ref(false)
const showPropertyBounds = ref(false)
const loading = ref(false)
const statusMessage = ref('Ready')
const activeTool = ref('select')
const mapProviders = [
  { id: 'osm', name: 'OpenStreetMap', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors' },
  { id: 'satellite', name: 'Satellite (Esri)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles &copy; Esri' },
  { id: 'google_sat', name: 'Google Satellite', url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', attribution: 'Map data &copy; Google' },
  { id: 'google_hybrid', name: 'Google Hybrid', url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', attribution: 'Map data &copy; Google' },
  { id: 'bing', name: 'Bing Aerial', url: 'https://ecn.t3.tiles.virtualearth.net/tiles/a{q}.jpeg?g=1', attribution: 'Map data &copy; Bing', subdomains: ['t0', 't1', 't2', 't3'] }
]
const selectedProvider = ref('satellite')

let resizeStartX = 0
let startWidth = 0

function startResize(e) {
  resizeStartX = e.clientX
  startWidth = sidebarWidth.value
  document.addEventListener('mousemove', doResize)
  document.addEventListener('mouseup', stopResize)
  e.preventDefault()
}

function doResize(e) {
  const dx = resizeStartX - e.clientX
  sidebarWidth.value = Math.max(280, Math.min(500, startWidth + dx))
}

function stopResize() {
  document.removeEventListener('mousemove', doResize)
  document.removeEventListener('mouseup', stopResize)
}

function setTool(tool) {
  activeTool.value = tool
  mapStore.setTool(tool)
  if (tool !== 'sam') {
    samStore.clearPreview()
  }
}

function selectProvider(id) {
  selectedProvider.value = id
  mapStore.setProvider(id)
}

async function loadImageFromUrl() {
  const url = prompt('Enter image URL (or use map provider):')
  if (url) {
    loading.value = true
    statusMessage.value = 'Loading image...'
    await mapStore.loadImageLayer(url)
    loading.value = false
    statusMessage.value = 'Image loaded'
  }
}

async function captureMapArea() {
  loading.value = true
  statusMessage.value = 'Capturing map area...'
  try {
    const bounds = mapStore.getMapBounds()
    if (!bounds) {
      alert('Please zoom to your property area first')
      return
    }
    await mapStore.captureMapImage(bounds)
    statusMessage.value = 'Map area captured'
  } catch (err) {
    console.error(err)
    statusMessage.value = 'Capture failed: ' + err.message
  }
  loading.value = false
}

async function runSAM() {
  if (!samStore.samReady) {
    loading.value = true
    statusMessage.value = 'Loading SAM model...'
    await samStore.initializeSAM()
    loading.value = false
  }
  if (samStore.samReady) {
    setTool('sam')
    statusMessage.value = 'Click on the map to segment a feature'
  }
}

async function saveProject() {
  const data = propertyStore.exportProject()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `property-map-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
  statusMessage.value = 'Project saved'
}

function loadProject() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async (e) => {
    const file = e.target.files[0]
    if (file) {
      loading.value = true
      statusMessage.value = 'Loading project...'
      const text = await file.text()
      const data = JSON.parse(text)
      propertyStore.importProject(data)
      loading.value = false
      statusMessage.value = 'Project loaded'
    }
  }
  input.click()
}

function exportGeoJSON() {
  const geojson = propertyStore.exportGeoJSON()
  const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `property-features-${Date.now()}.geojson`
  a.click()
  URL.revokeObjectURL(url)
  statusMessage.value = 'GeoJSON exported'
}

function newFeature(type) {
  propertyStore.startNewFeature(type)
  showFeatureEditor.value = true
}

function editFeature(feature) {
  propertyStore.selectFeature(feature.id)
  showFeatureEditor.value = true
}

function deleteFeature(feature) {
  if (confirm(`Delete ${feature.name}?`)) {
    propertyStore.deleteFeature(feature.id)
  }
}

onMounted(() => {
  mapStore.init()
  samStore.init()
  
  // Keyboard shortcuts
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
  
  switch(e.key) {
    case 'v': setTool('select'); break
    case 'p': setTool('draw'); break
    case 's': setTool('sam'); break
    case 'b': showPropertyBounds.value = !showPropertyBounds.value; break
    case 'Escape': 
      mapStore.cancelDrawing()
      samStore.clearPreview()
      break
    case 'Delete':
    case 'Backspace':
      if (propertyStore.selectedFeature) {
        deleteFeature(propertyStore.selectedFeature)
      }
      break
  }
}

const featureTypes = [
  { id: 'driveway', name: 'Driveway', color: '#8b7355', icon: '🛣️' },
  { id: 'roof', name: 'Roof', color: '#8b0000', icon: '🏠' },
  { id: 'lawn', name: 'Lawn', color: '#228b22', icon: '🌱' },
  { id: 'bed', name: 'Planting Bed', color: '#8fbc8f', icon: '🌿' },
  { id: 'walk', name: 'Walkway', color: '#d2b48c', icon: '🚶' },
  { id: 'tree', name: 'Tree Canopy', color: '#006400', icon: '🌳' },
  { id: 'patio', name: 'Patio', color: '#a0522d', icon: '🏗️' },
  { id: 'pool', name: 'Pool', color: '#00bfff', icon: '🏊' },
  { id: 'fence', name: 'Fence', color: '#696969', icon: '🚧' },
  { id: 'other', name: 'Other', color: '#808080', icon: '📦' }
]

const getFeatureType = (typeId) => featureTypes.find(t => t.id === typeId) || featureTypes[featureTypes.length - 1]
</script>

<template>
  <div class="app-layout">
    <!-- Sidebar Resize Handle -->
    <div class="sidebar-resize" @mousedown="startResize" title="Drag to resize"></div>
    
    <!-- Sidebar -->
    <aside class="sidebar" :style="{ width: sidebarWidth + 'px' }">
      <!-- Header -->
      <header class="app-header">
        <h1>Property Mapper</h1>
        <div class="subtitle">AI Overhead Property Mapping</div>
      </header>
      
      <!-- Map Provider -->
      <div class="panel">
        <div class="panel-title">Map Provider</div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          <button 
            v-for="p in mapProviders" 
            :key="p.id"
            class="provider-btn"
            :class="{ active: selectedProvider === p.id }"
            @click="selectProvider(p.id)"
            :title="p.name"
          >
            {{ p.name }}
          </button>
        </div>
        <div style="margin-top: 8px;">
          <button class="btn btn-secondary btn-block btn-sm" @click="loadImageFromUrl">
            Load Custom Image URL
          </button>
        </div>
        <div style="margin-top: 8px;">
          <button class="btn btn-primary btn-block btn-sm" @click="captureMapArea" :disabled="loading">
            Capture Current View
          </button>
        </div>
      </div>
      
      <!-- Tools -->
      <div class="panel">
        <div class="panel-title">Tools</div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
          <button class="btn" :class="[activeTool === 'select' ? 'btn-primary' : 'btn-secondary']" @click="setTool('select')">
            Select (V)
          </button>
          <button class="btn" :class="[activeTool === 'draw' ? 'btn-primary' : 'btn-secondary']" @click="setTool('draw')">
            Draw (P)
          </button>
          <button class="btn" :class="[activeTool === 'sam' ? 'btn-primary' : 'btn-secondary']" @click="runSAM" :disabled="loading">
            SAM Segment (S)
          </button>
          <button class="btn" :class="[showPropertyBounds ? 'btn-primary' : 'btn-secondary']" @click="showPropertyBounds = !showPropertyBounds">
            Bounds (B)
          </button>
        </div>
      </div>
      
      <!-- Property Bounds -->
      <PropertyBounds v-if="showPropertyBounds" @close="showPropertyBounds = false" />
      
      <!-- Feature List -->
      <div class="panel" style="flex: 1; min-height: 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <div class="panel-title" style="margin-bottom: 0;">Features ({{ propertyStore.features.length }})</div>
          <span style="font-size: 11px; color: #8b949e; font-family: monospace;">{{ propertyStore.totalArea.toFixed(1) }} sq ft</span>
        </div>
        <div class="feature-list">
          <div v-if="propertyStore.features.length === 0" style="color: #8b949e; font-size: 13px; text-align: center; padding: 20px;">
            No features yet. Click "Draw" or "SAM Segment" to start.
          </div>
          <div 
            v-for="feature in propertyStore.features" 
            :key="feature.id"
            class="feature-item"
            :class="{ active: propertyStore.selectedFeature?.id === feature.id }"
            @click="editFeature(feature)"
          >
            <div class="feature-color" :style="{ background: feature.color }"></div>
            <div class="feature-info">
              <div class="feature-name">{{ feature.name }}</div>
              <div class="feature-type">{{ getFeatureType(feature.type).icon }} {{ getFeatureType(feature.type).name }}</div>
              <div class="feature-area">{{ feature.area.toFixed(1) }} sq ft</div>
            </div>
            <div class="feature-actions">
              <button class="icon-btn" @click.stop="editFeature(feature)" title="Edit">✏️</button>
              <button class="icon-btn danger" @click.stop="deleteFeature(feature)" title="Delete">🗑️</button>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Add Feature Buttons -->
      <div class="panel">
        <div class="panel-title">Quick Add</div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
          <button 
            v-for="ft in featureTypes" 
            :key="ft.id"
            class="btn btn-secondary btn-sm"
            @click="newFeature(ft.id)"
            :style="{ borderLeft: '3px solid ' + ft.color }"
          >
            {{ ft.icon }} {{ ft.name }}
          </button>
        </div>
      </div>
      
      <!-- File Operations -->
      <div class="panel">
        <div class="panel-title">Project</div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
          <button class="btn btn-secondary btn-sm" @click="saveProject" :disabled="loading">Save Project</button>
          <button class="btn btn-secondary btn-sm" @click="loadProject" :disabled="loading">Load Project</button>
          <button class="btn btn-secondary btn-sm" @click="exportGeoJSON" :disabled="propertyStore.features.length === 0">Export GeoJSON</button>
          <button class="btn btn-primary btn-sm" @click="propertyStore.clearAll" :disabled="propertyStore.features.length === 0">Clear All</button>
        </div>
      </div>
    </aside>
    
    <!-- Main Content -->
    <main class="main-content">
      <!-- Map View -->
      <MapView 
        ref="mapView"
        :active-tool="activeTool"
        :selected-provider="selectedProvider"
        :property-bounds="propertyStore.propertyBounds"
        :features="propertyStore.features"
        :selected-feature-id="propertyStore.selectedFeature?.id"
        :sam-preview="samStore.preview"
        @map-click="handleMapClick"
        @feature-created="handleFeatureCreated"
        @feature-updated="handleFeatureUpdated"
        @bounds-changed="handleBoundsChanged"
      />
      
      <!-- Loading Overlay -->
      <div v-if="loading" class="loading-overlay">
        <div class="spinner"></div>
        <div>{{ statusMessage }}</div>
      </div>
      
      <!-- Status Bar -->
      <div class="status-bar">
        <div>{{ statusMessage }}</div>
        <div class="coord-display" v-if="mapStore.cursorCoord">
          {{ mapStore.cursorCoord.lng.toFixed(6) }}, {{ mapStore.cursorCoord.lat.toFixed(6) }}
        </div>
      </div>
    </main>
    
    <!-- Feature Editor Modal -->
    <FeatureEditor 
      v-if="showFeatureEditor"
      :feature="propertyStore.editingFeature"
      :feature-types="featureTypes"
      @save="handleFeatureSave"
      @cancel="showFeatureEditor = false"
    />
  </div>
</template>

<script>
export default {
  name: 'App',
  methods: {
    handleMapClick(event) {
      if (this.activeTool === 'sam' && this.samStore.samReady) {
        this.samStore.segmentAtPoint(event.coordinate)
      }
    },
    handleFeatureCreated(feature) {
      this.propertyStore.addFeature(feature)
      this.setTool('select')
    },
    handleFeatureUpdated(feature) {
      this.propertyStore.updateFeature(feature)
    },
    handleBoundsChanged(bounds) {
      this.propertyStore.setPropertyBounds(bounds)
    },
    handleFeatureSave(feature) {
      if (feature.id && this.propertyStore.features.find(f => f.id === feature.id)) {
        this.propertyStore.updateFeature(feature)
      } else {
        this.propertyStore.addFeature(feature)
      }
      this.showFeatureEditor = false
    }
  }
}
</script>