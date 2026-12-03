<script setup>
import { computed } from 'vue'
import { usePropertyStore } from '../stores/propertyStore'
import { useMapStore } from '../stores/mapStore'
import { useSAMStore } from '../stores/samStore'

const props = defineProps({
  sidebarWidth: Number,
  showFeatureEditor: Boolean,
  showPropertyBounds: Boolean,
  loading: Boolean,
  statusMessage: String,
  activeTool: String,
  selectedProvider: String,
  mapProviders: Array,
  featureTypes: Array
})

const emit = defineEvents([
  'start-resize',
  'set-tool',
  'select-provider',
  'load-image-url',
  'capture-map-area',
  'run-sam',
  'save-project',
  'load-project',
  'export-geojson',
  'new-feature',
  'edit-feature',
  'delete-feature',
  'close-bounds',
  'toggle-bounds'
])

const propertyStore = usePropertyStore()
const mapStore = useMapStore()
const samStore = useSAMStore()

const getFeatureType = (typeId) => props.featureTypes.find(t => t.id === typeId) || props.featureTypes[props.featureTypes.length - 1]
</script>

<template>
  <aside class="sidebar" :style="{ width: sidebarWidth + 'px' }">
    <div class="sidebar-resize" @mousedown="$emit('start-resize', $event)" title="Drag to resize"></div>
    
    <header class="app-header">
      <h1>Property Mapper</h1>
      <div class="subtitle">AI Overhead Property Mapping</div>
    </header>
    
    <div class="panel">
      <div class="panel-title">Map Provider</div>
      <div style="display: flex; flex-wrap: wrap; gap: 6px;">
        <button 
          v-for="p in mapProviders" 
          :key="p.id"
          class="provider-btn"
          :class="{ active: selectedProvider === p.id }"
          @click="$emit('select-provider', p.id)"
          :title="p.name"
        >
          {{ p.name }}
        </button>
      </div>
      <div style="margin-top: 8px;">
        <button class="btn btn-secondary btn-block btn-sm" @click="$emit('load-image-url')">
          Load Custom Image URL
        </button>
      </div>
      <div style="margin-top: 8px;">
        <button class="btn btn-primary btn-block btn-sm" @click="$emit('capture-map-area')" :disabled="loading">
          Capture Current View
        </button>
      </div>
    </div>
    
    <div class="panel">
      <div class="panel-title">Tools</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
        <button class="btn" :class="[activeTool === 'select' ? 'btn-primary' : 'btn-secondary']" @click="$emit('set-tool', 'select')">
          Select (V)
        </button>
        <button class="btn" :class="[activeTool === 'draw' ? 'btn-primary' : 'btn-secondary']" @click="$emit('set-tool', 'draw')">
          Draw (P)
        </button>
        <button class="btn" :class="[activeTool === 'sam' ? 'btn-primary' : 'btn-secondary']" @click="$emit('run-sam')" :disabled="loading">
          SAM Segment (S)
        </button>
        <button class="btn" :class="[showPropertyBounds ? 'btn-primary' : 'btn-secondary']" @click="$emit('toggle-bounds')">
          Bounds (B)
        </button>
      </div>
    </div>
    
    <slot name="bounds" v-if="showPropertyBounds"></slot>
    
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
          @click="$emit('edit-feature', feature)"
        >
          <div class="feature-color" :style="{ background: feature.color }"></div>
          <div class="feature-info">
            <div class="feature-name">{{ feature.name }}</div>
            <div class="feature-type">{{ getFeatureType(feature.type).icon }} {{ getFeatureType(feature.type).name }}</div>
            <div class="feature-area">{{ feature.area.toFixed(1) }} sq ft</div>
          </div>
          <div class="feature-actions">
            <button class="icon-btn" @click.stop="$emit('edit-feature', feature)" title="Edit">✏️</button>
            <button class="icon-btn danger" @click.stop="$emit('delete-feature', feature)" title="Delete">🗑️</button>
          </div>
        </div>
      </div>
    </div>
    
    <div class="panel">
      <div class="panel-title">Quick Add</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
        <button 
          v-for="ft in featureTypes" 
          :key="ft.id"
          class="btn btn-secondary btn-sm"
          @click="$emit('new-feature', ft.id)"
          :style="{ borderLeft: '3px solid ' + ft.color }"
        >
          {{ ft.icon }} {{ ft.name }}
        </button>
      </div>
    </div>
    
    <div class="panel">
      <div class="panel-title">Project</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
        <button class="btn btn-secondary btn-sm" @click="$emit('save-project')" :disabled="loading">Save Project</button>
        <button class="btn btn-secondary btn-sm" @click="$emit('load-project')" :disabled="loading">Load Project</button>
        <button class="btn btn-secondary btn-sm" @click="$emit('export-geojson')" :disabled="propertyStore.features.length === 0">Export GeoJSON</button>
        <button class="btn btn-primary btn-sm" @click="propertyStore.clearAll" :disabled="propertyStore.features.length === 0">Clear All</button>
      </div>
    </div>
  </aside>
</template>