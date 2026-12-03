import { defineStore } from 'vue'
import { v4 as uuidv4 } from 'uuid'

// Simple UUID generator
function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

function calculatePolygonArea(coordinates) {
  // coordinates: [[lng, lat], ...] - assumes planar approximation for small areas
  // Convert to local metric coordinates for accurate area
  if (coordinates.length < 3) return 0
  
  // Use centroid as origin for local projection
  const centroid = coordinates.reduce((acc, c) => [acc[0] + c[0], acc[1] + c[1]], [0, 0]).map(v => v / coordinates.length)
  
  // Approximate meters per degree at this latitude
  const latRad = centroid[1] * Math.PI / 180
  const mPerDegLat = 111320
  const mPerDegLng = 111320 * Math.cos(latRad)
  
  // Project to local meters
  const localCoords = coordinates.map(c => [
    (c[0] - centroid[0]) * mPerDegLng,
    (c[1] - centroid[1]) * mPerDegLat
  ])
  
  // Shoelace formula
  let area = 0
  for (let i = 0; i < localCoords.length; i++) {
    const j = (i + 1) % localCoords.length
    area += localCoords[i][0] * localCoords[j][1]
    area -= localCoords[j][0] * localCoords[i][1]
  }
  area = Math.abs(area) / 2
  
  // Convert to square feet
  return area * 10.764
}

function simplifyPolygon(coordinates, tolerance = 0.000001) {
  // Douglas-Peucker simplification
  if (coordinates.length <= 2) return coordinates
  
  function pointLineDistance(point, start, end) {
    const x = point[0], y = point[1]
    const x1 = start[0], y1 = start[1]
    const x2 = end[0], y2 = end[1]
    const num = Math.abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1))
    const den = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
    return den === 0 ? Math.sqrt((x - x1) ** 2 + (y - y1) ** 2) : num / den
  }
  
  function simplify(points, start, end, tolerance, result) {
    let maxDist = 0
    let index = 0
    for (let i = start + 1; i < end; i++) {
      const dist = pointLineDistance(points[i], points[start], points[end])
      if (dist > maxDist) {
        maxDist = dist
        index = i
      }
    }
    if (maxDist > tolerance) {
      simplify(points, start, index, tolerance, result)
      result.push(points[index])
      simplify(points, index, end, tolerance, result)
    }
  }
  
  const result = [coordinates[0]]
  simplify(coordinates, 0, coordinates.length - 1, tolerance, result)
  result.push(coordinates[coordinates.length - 1])
  return result
}

export const usePropertyStore = defineStore('property', {
  state: () => ({
    features: [],
    propertyBounds: null,
    selectedFeatureId: null,
    editingFeature: null,
    projectName: 'Untitled Property',
    projectNotes: '',
    crs: 'EPSG:4326' // WGS84
  }),
  
  getters: {
    selectedFeature: (state) => state.features.find(f => f.id === state.selectedFeatureId) || null,
    totalArea: (state) => state.features.reduce((sum, f) => sum + (f.area || 0), 0),
    featuresByType: (state) => {
      const grouped = {}
      state.features.forEach(f => {
        if (!grouped[f.type]) grouped[f.type] = []
        grouped[f.type].push(f)
      })
      return grouped
    }
  },
  
  actions: {
    addFeature(featureData) {
      const feature = {
        id: generateId(),
        name: featureData.name || 'Unnamed',
        type: featureData.type || 'other',
        color: featureData.color || '#808080',
        geometry: featureData.geometry, // GeoJSON Polygon coordinates [[[lng, lat], ...]]
        coordinates: featureData.coordinates || (featureData.geometry?.coordinates?.[0] || []),
        area: featureData.area || calculatePolygonArea(featureData.coordinates || featureData.geometry?.coordinates?.[0] || []),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: featureData.metadata || {}
      }
      this.features.push(feature)
      this.selectFeature(feature.id)
      return feature
    },
    
    updateFeature(featureData) {
      const index = this.features.findIndex(f => f.id === featureData.id)
      if (index !== -1) {
        const coords = featureData.coordinates || featureData.geometry?.coordinates?.[0] || this.features[index].coordinates
        const area = calculatePolygonArea(coords)
        this.features[index] = {
          ...this.features[index],
          ...featureData,
          coordinates: coords,
          geometry: featureData.geometry || { type: 'Polygon', coordinates: [coords] },
          area,
          updatedAt: new Date().toISOString()
        }
      }
    },
    
    deleteFeature(id) {
      this.features = this.features.filter(f => f.id !== id)
      if (this.selectedFeatureId === id) {
        this.selectedFeatureId = null
      }
    },
    
    selectFeature(id) {
      this.selectedFeatureId = id
    },
    
    startNewFeature(type, featureTypes) {
      const typeDef = featureTypes.find(t => t.id === type) || featureTypes[featureTypes.length - 1]
      this.editingFeature = {
        id: null,
        name: typeDef.name,
        type: typeDef.id,
        color: typeDef.color,
        geometry: null,
        coordinates: [],
        area: 0,
        metadata: {}
      }
    },
    
    setEditingFeature(feature) {
      this.editingFeature = feature ? {
        ...feature,
        coordinates: feature.coordinates || feature.geometry?.coordinates?.[0] || []
      } : null
    },
    
    clearEditingFeature() {
      this.editingFeature = null
    },
    
    setPropertyBounds(bounds) {
      // bounds: { type: 'Polygon', coordinates: [[[lng, lat], ...]] }
      this.propertyBounds = bounds
    },
    
    clearPropertyBounds() {
      this.propertyBounds = null
    },
    
    clearAll() {
      this.features = []
      this.propertyBounds = null
      this.selectedFeatureId = null
      this.editingFeature = null
    },
    
    exportProject() {
      return {
        name: this.projectName,
        notes: this.projectNotes,
        crs: this.crs,
        propertyBounds: this.propertyBounds,
        features: this.features.map(f => ({
          id: f.id,
          name: f.name,
          type: f.type,
          color: f.color,
          geometry: f.geometry,
          area: f.area,
          createdAt: f.createdAt,
          updatedAt: f.updatedAt,
          metadata: f.metadata
        })),
        exportedAt: new Date().toISOString()
      }
    },
    
    importProject(data) {
      this.projectName = data.name || 'Untitled Property'
      this.projectNotes = data.notes || ''
      this.propertyBounds = data.propertyBounds || null
      this.features = (data.features || []).map(f => ({
        ...f,
        coordinates: f.geometry?.coordinates?.[0] || f.coordinates || []
      }))
      this.selectedFeatureId = null
    },
    
    exportGeoJSON() {
      return {
        type: 'FeatureCollection',
        features: [
          ...(this.propertyBounds ? [{
            type: 'Feature',
            properties: { name: 'Property Bounds', type: 'property_bounds' },
            geometry: this.propertyBounds
          }] : []),
          ...this.features.map(f => ({
            type: 'Feature',
            properties: {
              id: f.id,
              name: f.name,
              type: f.type,
              color: f.color,
              area_sqft: f.area,
              createdAt: f.createdAt,
              updatedAt: f.updatedAt,
              ...f.metadata
            },
            geometry: f.geometry || { type: 'Polygon', coordinates: [f.coordinates] }
          }))
        ]
      }
    }
  }
})