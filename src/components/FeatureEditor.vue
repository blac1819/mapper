<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  feature: Object,
  featureTypes: Array
})

const emit = defineEvents(['save', 'cancel'])

const form = ref({
  name: '',
  type: '',
  color: '',
  coordinates: [],
  metadata: {}
})

const getFeatureType = (typeId) => props.featureTypes.find(t => t.id === typeId) || props.featureTypes[props.featureTypes.length - 1]

watch(() => props.feature, (feature) => {
  if (feature) {
    form.value = {
      name: feature.name || '',
      type: feature.type || 'other',
      color: feature.color || '#808080',
      coordinates: feature.coordinates || feature.geometry?.coordinates?.[0] || [],
      metadata: feature.metadata || {}
    }
  }
}, { immediate: true, deep: true })

function handleSave() {
  emit('save', {
    ...form.value,
    id: props.feature?.id || null,
    geometry: form.value.coordinates.length > 0 ? { type: 'Polygon', coordinates: [form.value.coordinates] } : null,
    area: 0 // Will be calculated by store
  })
}

function handleCancel() {
  emit('cancel')
}

const typeOptions = computed(() => props.featureTypes.map(t => ({ value: t.id, label: `${t.icon} ${t.name}`, color: t.color })))
</script>

<template>
  <div class="modal-overlay" @click.self="handleCancel">
    <div class="modal">
      <h2 class="modal-title">{{ props.feature?.id ? 'Edit Feature' : 'New Feature' }}</h2>
      
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <div>
          <label style="display: block; font-size: 12px; color: #8b949e; margin-bottom: 4px;">Name</label>
          <input v-model="form.name" class="input" placeholder="Feature name" />
        </div>
        
        <div>
          <label style="display: block; font-size: 12px; color: #8b949e; margin-bottom: 4px;">Type</label>
          <select v-model="form.type" class="select">
            <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value" :style="{ borderLeft: '3px solid ' + opt.color }">
              {{ opt.label }}
            </option>
          </select>
        </div>
        
        <div>
          <label style="display: block; font-size: 12px; color: #8b949e; margin-bottom: 4px;">Color</label>
          <input v-model="form.color" type="color" style="width: 60px; height: 36px; border: 1px solid #30363d; border-radius: 6px; background: #0d1117; cursor: pointer;" />
        </div>
        
        <div>
          <label style="display: block; font-size: 12px; color: #8b949e; margin-bottom: 4px;">Coordinates ({{ form.coordinates.length }} points)</label>
          <div style="font-size: 11px; color: #8b949e; font-family: monospace; background: #0d1117; padding: 8px; border-radius: 6px; border: 1px solid #30363d; max-height: 150px; overflow-y: auto;">
            <div v-for="(coord, i) in form.coordinates" :key="i">
              [{ coord[0].toFixed(6) }}, {{ coord[1].toFixed(6) }}]
            </div>
            <div v-if="form.coordinates.length === 0" style="color: #484f58;">No coordinates yet. Draw on map or use SAM.</div>
          </div>
        </div>
        
        <div>
          <label style="display: block; font-size: 12px; color: #8b949e; margin-bottom: 4px;">Notes</label>
          <textarea v-model="form.metadata.notes" class="input" rows="3" placeholder="Optional notes..."></textarea>
        </div>
      </div>
      
      <div class="modal-actions">
        <button class="btn btn-secondary" @click="handleCancel">Cancel</button>
        <button class="btn btn-primary" @click="handleSave" :disabled="form.coordinates.length < 3">Save Feature</button>
      </div>
    </div>
  </div>
</template>