import { defineStore } from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import ImageLayer from 'ol/layer/Image'
import ImageStatic from 'ol/source/ImageStatic'
import OSM from 'ol/source/OSM'
import XYZ from 'ol/source/XYZ'
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj'
import { getArea } from 'ol/sphere'
import { Polygon, Feature } from 'ol/geom'
import { Style, Fill, Stroke, Circle as CircleStyle } from 'ol/style'
import Draw from 'ol/interaction/Draw'
import Select from 'ol/interaction/Select'
import Modify from 'ol/interaction/Modify'
import { click, pointerMove } from 'ol/events/condition'
import { unByKey } from 'ol/Observable'

export const useMapStore = defineStore('map', {
  state: () => ({
    map: null,
    view: null,
    baseLayer: null,
    imageLayer: null,
    featureSource: null,
    featureLayer: null,
    boundsSource: null,
    boundsLayer: null,
    drawInteraction: null,
    selectInteraction: null,
    modifyInteraction: null,
    currentTool: 'select',
    currentProvider: 'satellite',
    cursorCoordinate: null,
    mapProviders: {
      osm: { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors', subdomains: ['a', 'b', 'c'] },
      satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles &copy; Esri' },
      google_sat: { url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', attribution: 'Map data &copy; Google' },
      google_hybrid: { url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', attribution: 'Map data &copy; Google' },
      bing: { url: 'https://ecn.t3.tiles.virtualearth.net/tiles/a{q}.jpeg?g=1', attribution: 'Map data &copy; Bing', subdomains: ['t0', 't1', 't2', 't3'] }
    }
  }),
  
  getters: {
    cursorCoord: (state) => state.cursorCoordinate ? { lng: state.cursorCoordinate[0], lat: state.cursorCoordinate[1] } : null
  },
  
  actions: {
    init() {
      if (this.map) return
      
      // Feature source and layer
      this.featureSource = new VectorSource()
      this.featureLayer = new VectorLayer({
        source: this.featureSource,
        style: (feature) => this.getFeatureStyle(feature),
        zIndex: 10
      })
      
      // Bounds source and layer
      this.boundsSource = new VectorSource()
      this.boundsLayer = new VectorLayer({
        source: this.boundsSource,
        style: new Style({
          stroke: new Stroke({ color: '#f78166', width: 2, lineDash: [8, 4] }),
          fill: new Fill({ color: 'rgba(247, 129, 102, 0.1)' })
        }),
        zIndex: 5
      })
      
      // Initial base layer (satellite)
      this.baseLayer = new TileLayer({
        source: new XYZ({
          url: this.mapProviders.satellite.url,
          attributions: this.mapProviders.satellite.attribution
        }),
        zIndex: 0
      })
      
      // Create map
      this.view = new View({
        center: fromLonLat([-95.3698, 29.7604]), // Houston default
        zoom: 19,
        maxZoom: 22,
        minZoom: 2
      })
      
      this.map = new Map({
        target: 'map',
        layers: [this.baseLayer, this.boundsLayer, this.featureLayer],
        view: this.view
      })
      
      // Coordinate tracking
      this.map.on('pointermove', (e) => {
        if (e.dragging) return
        const coord = toLonLat(e.coordinate)
        this.cursorCoordinate = coord
      })
      
      // Initialize interactions
      this.initInteractions()
    },
    
    initInteractions() {
      // Select interaction
      this.selectInteraction = new Select({
        condition: click,
        layers: [this.featureLayer],
        style: (feature) => this.getFeatureStyle(feature, true)
      })
      this.selectInteraction.on('select', (e) => {
        if (e.selected.length > 0) {
          this.map.dispatchEvent({ type: 'feature-selected', feature: e.selected[0] })
        } else {
          this.map.dispatchEvent({ type: 'feature-unselected' })
        }
      })
      this.map.addInteraction(this.selectInteraction)
      
      // Modify interaction
      this.modifyInteraction = new Modify({
        features: this.selectInteraction.getFeatures()
      })
      this.modifyInteraction.on('modifyend', (e) => {
        const feature = e.features.item(0)
        if (feature) {
          this.map.dispatchEvent({ type: 'feature-modified', feature })
        }
      })
      this.map.addInteraction(this.modifyInteraction)
      
      // Draw interaction (initially inactive)
      this.drawInteraction = new Draw({
        source: this.featureSource,
        type: 'Polygon',
        style: new Style({
          stroke: new Stroke({ color: '#58a6ff', width: 2, lineDash: [4, 4] }),
          fill: new Fill({ color: 'rgba(88, 166, 255, 0.1)' })
        })
      })
      this.drawInteraction.on('drawend', (e) => {
        const coords = e.feature.getGeometry().getCoordinates()[0]
        const lonLatCoords = coords.map(c => toLonLat(c))
        this.map.dispatchEvent({ type: 'feature-drawn', coordinates: lonLatCoords })
      })
      // Don't add yet - activated by tool
    },
    
    getFeatureStyle(feature, selected = false) {
      const color = feature.get('color') || '#808080'
      const isPreview = feature.get('isPreview')
      return new Style({
        stroke: new Stroke({ 
          color: selected ? '#fff' : (isPreview ? '#fff' : color), 
          width: selected ? 3 : (isPreview ? 2 : 1.5),
          lineDash: isPreview ? [6, 3] : undefined
        }),
        fill: new Fill({ 
          color: selected ? color + '80' : (isPreview ? color + '40' : color + '50') 
        })
      })
    },
    
    setTool(tool) {
      this.currentTool = tool
      
      // Remove draw interaction
      if (this.drawInteraction) {
        this.map.removeInteraction(this.drawInteraction)
      }
      
      // Remove modify interaction
      if (this.modifyInteraction) {
        this.map.removeInteraction(this.modifyInteraction)
      }
      
      switch (tool) {
        case 'draw':
          this.drawInteraction = new Draw({
            source: this.featureSource,
            type: 'Polygon',
            style: new Style({
              stroke: new Stroke({ color: '#58a6ff', width: 2, lineDash: [4, 4] }),
              fill: new Fill({ color: 'rgba(88, 166, 255, 0.1)' })
            })
          })
          this.drawInteraction.on('drawend', (e) => {
            const coords = e.feature.getGeometry().getCoordinates()[0]
            const lonLatCoords = coords.map(c => toLonLat(c))
            this.map.dispatchEvent({ type: 'feature-drawn', coordinates: lonLatCoords })
            // Remove the drawn feature from source (we'll add proper one via store)
            this.featureSource.removeFeature(e.feature)
          })
          this.map.addInteraction(this.drawInteraction)
          break
          
        case 'select':
          this.modifyInteraction = new Modify({
            features: this.selectInteraction.getFeatures()
          })
          this.modifyInteraction.on('modifyend', (e) => {
            const feature = e.features.item(0)
            if (feature) {
              this.map.dispatchEvent({ type: 'feature-modified', feature })
            }
          })
          this.map.addInteraction(this.modifyInteraction)
          break
          
        case 'sam':
          // SAM tool - handled by click events
          break
      }
    },
    
    setProvider(providerId) {
      this.currentProvider = providerId
      const provider = this.mapProviders[providerId]
      if (!provider) return
      
      if (this.baseLayer) {
        this.map.removeLayer(this.baseLayer)
      }
      
      let source
      if (provider.subdomains) {
        source = new XYZ({
          url: provider.url,
          attributions: provider.attribution,
          tileUrlFunction: (tileCoord) => {
            if (!tileCoord) return ''
            const z = tileCoord[0]
            const x = tileCoord[1]
            const y = -tileCoord[2] - 1
            const subdomain = provider.subdomains[(x + y) % provider.subdomains.length]
            return provider.url.replace('{s}', subdomain).replace('{z}', z).replace('{x}', x).replace('{y}', y)
          }
        })
      } else {
        source = new XYZ({
          url: provider.url,
          attributions: provider.attribution
        })
      }
      
      this.baseLayer = new TileLayer({ source, zIndex: 0 })
      this.map.getLayers().insertAt(0, this.baseLayer)
    },
    
    loadImageLayer(imageUrl) {
      if (this.imageLayer) {
        this.map.removeLayer(this.imageLayer)
      }
      
      // For a simple image overlay, we need bounds
      // This is a placeholder - in reality you'd georeference the image
      const extent = this.view.calculateExtent(this.map.getSize())
      
      this.imageLayer = new ImageLayer({
        source: new ImageStatic({
          url: imageUrl,
          imageExtent: extent,
          projection: 'EPSG:3857'
        }),
        opacity: 0.8,
        zIndex: 1
      })
      
      this.map.getLayers().insertAt(1, this.imageLayer)
    },
    
    captureMapImage(bounds) {
      // This would capture the current map view as an image
      // For now, return the bounds for georeferencing
      return Promise.resolve(bounds)
    },
    
    getMapBounds() {
      const extent = this.view.calculateExtent(this.map.getSize())
      const [minLon, minLat, maxLon, maxLat] = transformExtent(extent, 'EPSG:3857', 'EPSG:4326')
      return { minLon, minLat, maxLon, maxLat }
    },
    
    addFeature(featureData) {
      const coords = featureData.coordinates.map(c => fromLonLat(c))
      const polygon = new Polygon([coords])
      const feature = new Feature({ geometry: polygon })
      feature.set('id', featureData.id)
      feature.set('color', featureData.color)
      feature.set('name', featureData.name)
      feature.set('type', featureData.type)
      this.featureSource.addFeature(feature)
      return feature
    },
    
    updateFeature(featureData) {
      const feature = this.featureSource.getFeatureById(featureData.id)
      if (feature) {
        const coords = featureData.coordinates.map(c => fromLonLat(c))
        feature.getGeometry().setCoordinates([coords])
        feature.set('color', featureData.color)
        feature.set('name', featureData.name)
        feature.set('type', featureData.type)
        this.featureSource.changed()
      }
    },
    
    removeFeature(id) {
      const feature = this.featureSource.getFeatureById(id)
      if (feature) {
        this.featureSource.removeFeature(feature)
      }
    },
    
    setFeatures(features) {
      this.featureSource.clear()
      features.forEach(f => this.addFeature(f))
    },
    
    setPropertyBounds(bounds) {
      this.boundsSource.clear()
      if (bounds && bounds.coordinates) {
        const coords = bounds.coordinates[0].map(c => fromLonLat(c))
        const polygon = new Polygon([coords])
        const feature = new Feature({ geometry: polygon })
        this.boundsSource.addFeature(feature)
      }
    },
    
    addSAMPreview(coordinates, color) {
      // Remove existing preview
      this.featureSource.getFeatures().forEach(f => {
        if (f.get('isPreview')) this.featureSource.removeFeature(f)
      })
      
      if (!coordinates || coordinates.length === 0) return
      
      const coords = coordinates.map(c => fromLonLat(c))
      const polygon = new Polygon([coords])
      const feature = new Feature({ geometry: polygon, isPreview: true })
      feature.set('color', color || '#58a6ff')
      this.featureSource.addFeature(feature)
    },
    
    clearSAMPreview() {
      this.featureSource.getFeatures().forEach(f => {
        if (f.get('isPreview')) this.featureSource.removeFeature(f)
      })
    },
    
    selectFeature(id) {
      this.selectInteraction.getFeatures().clear()
      const feature = this.featureSource.getFeatureById(id)
      if (feature) {
        this.selectInteraction.getFeatures().push(feature)
      }
    },
    
    cancelDrawing() {
      if (this.drawInteraction) {
        this.map.removeInteraction(this.drawInteraction)
      }
    },
    
    destroy() {
      if (this.map) {
        this.map.setTarget(null)
        this.map = null
      }
    }
  }
})