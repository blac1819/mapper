<script setup>
import { ref, watch } from 'vue'
import { useMapStore } from '../stores/mapStore'
import { usePropertyStore } from '../stores/propertyStore'

const props = defineProps({
  bounds: Object
})

const emit = defineEvents(['close', 'save', 'clear'])

const mapStore = useMapStore()
const propertyStore = usePropertyStore()

const boundsMode = ref('draw') // 'draw' or 'box'
const drawing = ref(false)
let drawInteraction = null

function startDrawing() {
  drawing.value = true
  // Add draw interaction for property bounds
  // This would be implemented in mapStore
}

function stopDrawing() {
  drawing.value = false
}

function clearBounds() {
  if (confirm('Clear property bounds?')) {
    propertyStore.clearPropertyBounds()
    emit('clear')
  }
}

function useCurrentView() {
  const extent = mapStore.getMapBounds()
  if (extent) {
    const bounds = {
      type: 'Polygon',
      coordinates: [[
        [extent.minLon, extent.minLat],
        [extent.maxLon, extent.minLat],
        [extent.maxLon, extent.maxLat],
        [extent.minLon, extent.maxLat],
        [extent.minLon, extent.minLat]
      ]]
    }
    propertyStore.setPropertyBounds(bounds)
    emit('save', bounds)
  }
}

function manualEntry() {
  const input = prompt('Enter bounds as: minLng,minLat,maxLng,maxLat')
  if (input) {
    const [minLon, minLat, maxLon, maxLat] = input.split(',').map(parseFloat)
    if (!isNaN(minLon) && !isNaN(minLat) && !isNaN(maxLon) && !isNaN(maxLat)) {
      const bounds = {
        type: 'Polygon',
        coordinates: [[
          [minLon, minLat],
          [maxLon, minLat],
          [maxLon, maxLat],
          [minLon, maxLat],
          [minLon, minLat]
        ]]
      }
      propertyStore.setPropertyBounds(bounds)
      emit('save', bounds)
    }
  }
}
</script>

<template>
  <div class="panel">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
      <div class="panel-title" style="margin-bottom: 0;">Property Bounds</div>
      <button class="btn btn-ghost btn-sm" @click="$emit('close')" title="Close">✕</button>
    </div>
    
    <div v-if="propertyStore.propertyBounds" style="margin-bottom: 12px; padding: 8px; background: #21262d; border-radius: 6px; font-size: 12px;">
      <div style="color: #8b949e;">Bounds set ({{ propertyStore.propertyBounds.coordinates[0].length - 1 }} corners)</div>
      <div style="color: #8b949e; font-family: monospace; font-size: 10px; margin-top: 4px;">
        {{ propertyStore.propertyBounds.coordinates[0].map(c => '[' + c[0].toFixed(6) + ', ' + c[1].toFixed(6) + ']').join(', ') }}
      </div>
    </div>
    
    <div v-else style="margin-bottom: 12px; color: #8b949e; font-size: 12px;">
      No property bounds defined yet.
    </div>
    
    <div style="display: flex; flex-direction: column; gap: 8px;">
      <button class="btn btn-secondary btn-sm" @click="useCurrentView">
        Use Current Map View
      </button>
      <button class="btn btn-secondary btn-sm" @click="manualEntry">
        Enter Coordinates Manually
      </button>
      <button class="btn btn-secondary btn-sm" :class="{ 'btn-primary': drawing }" @click="drawing = !drawing">
        {{ drawing ? 'Stop Drawing' : 'Draw Bounds on Map' }}
      </button>
      <button class="btn btn-danger btn-sm" @click="clearBounds" v-if="propertyStore.propertyBounds">
        Clear Bounds
      </button>
    </div>
  </div>
</template>