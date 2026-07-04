import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Trash2, MapPin, AlertCircle, Edit2, Check } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import './DeliveryZonesModal.css';

// Fix para warning molesto en la consola de "Deprecated use of _flat"
if (L && L.LineUtil && L.LineUtil.isFlat) {
  L.Polyline._flat = L.LineUtil.isFlat;
}

// ============================================================
// FUNCIONES AUXILIARES (Algoritmos de geometría)
// ============================================================

const isPointInPolygon = (point, polygonVertices) => {
  const x = point[1]; // lng
  const y = point[0]; // lat
  let inside = false;
  for (let i = 0, j = polygonVertices.length - 1; i < polygonVertices.length; j = i++) {
    const xi = polygonVertices[i][0], yi = polygonVertices[i][1];
    const xj = polygonVertices[j][0], yj = polygonVertices[j][1];
    const intersect = ((yi > y) != (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

const revisarZonaEndpoint = async (lat, lng, zonas) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const punto = [lat, lng];
      const zonaEncontrada = zonas.find(zona => {
        if (zona.layer && typeof zona.layer.contains === 'function') {
          return zona.layer.contains(punto);
        } else if (zona.geojson && zona.geojson.coordinates) {
          return isPointInPolygon(punto, zona.geojson.coordinates[0]);
        }
        return false;
      });
      resolve(zonaEncontrada || null);
    }, 100);
  });
};

const obtenerCostoEndpoint = async (lat, lng, zonas) => {
  const zona = await revisarZonaEndpoint(lat, lng, zonas);
  if (zona) {
    return {
      costo: zona.price,
      zonaNombre: zona.name,
      mensaje: `Envío a ${zona.name}: $${zona.price.toFixed(2)}`
    };
  } else {
    return {
      costo: null,
      zonaNombre: null,
      mensaje: '❌ La ubicación está fuera de todas las zonas de reparto.'
    };
  }
};

// ============================================================
// COMPONENTE MODAL PRINCIPAL
// ============================================================

const DeliveryZonesModal = ({ isOpen, onClose, onSave, initialZones = [] }) => {
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  
  const [zonas, setZonas] = useState([]);
  const [puntoSeleccionado, setPuntoSeleccionado] = useState(null);
  const [consultando, setConsultando] = useState(false);
  const [resultadoCosto, setResultadoCosto] = useState('');
  const [showSimulator, setShowSimulator] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState(null);

  const generateUniqueId = () => Date.now() + Math.random();

  // Función genérica para autoguardar a la base de datos
  const autoSaveZones = (currentZones) => {
    const zonasParaGuardar = currentZones.map(zona => {
      const currentGeojson = zona.layer ? zona.layer.toGeoJSON().geometry : zona.geojson;
      return {
        type: 'Feature',
        geometry: currentGeojson,
        properties: {
          nombre: zona.name,
          precio_envio: zona.price
        }
      };
    });
    onSave(zonasParaGuardar);
  };

  useEffect(() => {
    if (isOpen && initialZones.length > 0) {
      const loadedZones = initialZones.map((feature) => ({
        id: generateUniqueId(),
        name: feature.properties.nombre,
        price: feature.properties.precio_envio,
        geojson: feature.geometry,
        layer: null
      }));
      setZonas(loadedZones);
    } else if (isOpen && initialZones.length === 0) {
      setZonas([]);
    }
  }, [isOpen, initialZones]);

  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    
    // Limpiar capas antiguas si existen en el mapa y no en `zonas`
    const currentLayerIds = zonas.map(z => z.layer?._leaflet_id).filter(Boolean);
    map.eachLayer(layer => {
      if (layer instanceof L.Polygon && !currentLayerIds.includes(layer._leaflet_id)) {
        map.removeLayer(layer);
      }
    });

    zonas.forEach(zona => {
      if (zona.geojson && !zona.layer) {
        const geojsonLayer = L.geoJSON(zona.geojson, {
          style: {
            color: '#3498db',
            weight: 3,
            opacity: 0.7,
            fillColor: '#2ecc71',
            fillOpacity: 0.3
          }
        });
        
        const layers = geojsonLayer.getLayers();
        if (layers.length > 0) {
          const layer = layers[0];
          layer.addTo(map);
          layer.bindPopup(`<b>${zona.name}</b><br>Envío: $${zona.price.toFixed(2)}`);
          zona.layer = layer;

          // Eventos de edición de Geoman para capas existentes
          layer.on('pm:edit', () => {
            setZonas(prev => {
              const updated = prev.map(z => z.id === zona.id ? { ...z, geojson: layer.toGeoJSON().geometry } : z);
              autoSaveZones(updated);
              return updated;
            });
          });
        }
      }
    });
  }, [zonas]);

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([-34.6037, -58.3816], 13);
    mapRef.current = map;

    let userInteracted = false;
    map.once('dragstart zoomstart mousedown', () => {
      userInteracted = true;
    });

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (mapRef.current && !userInteracted) {
            mapRef.current.setView([position.coords.latitude, position.coords.longitude], 14);
          }
        },
        (error) => {
          console.warn('No se pudo obtener la ubicación actual:', error);
        }
      );
    }

    setTimeout(() => {
      if (map) map.invalidateSize();
    }, 250);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

    // Configurar Geoman
    map.pm.addControls({
      position: 'topleft',
      drawMarker: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: false,
      drawCircle: false,
      drawText: false,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      removalMode: true
    });

    // Habilitar snapping magnético global
    map.pm.setGlobalOptions({
      snappable: true,
      snapDistance: 20, // Pixeles de atracción
      allowSelfIntersection: false,
      pathOptions: {
        color: '#3498db',
        weight: 3,
        opacity: 0.7,
        fillColor: '#2ecc71',
        fillOpacity: 0.3
      }
    });

    // Eventos de creación (Geoman)
    map.on('pm:create', (e) => {
      const layer = e.layer;
      const geojson = layer.toGeoJSON().geometry;
      
      setZonas(prev => {
        const nombreZona = `Zona ${prev.length + 1}`;
        const precioZona = 5.00;
        
        const nuevaZona = {
          id: generateUniqueId(),
          name: nombreZona,
          price: precioZona,
          layer: layer,
          geojson: geojson
        };
        
        layer.bindPopup(`<b>${nombreZona}</b><br>Envío: $${precioZona.toFixed(2)}`);
        
        // Escuchar cambios en este nuevo polígono
        layer.on('pm:edit', () => {
          setZonas(currentZones => {
            const updated = currentZones.map(z => z.id === nuevaZona.id ? { ...z, geojson: layer.toGeoJSON().geometry } : z);
            autoSaveZones(updated);
            return updated;
          });
        });

        const updatedZones = [...prev, nuevaZona];
        autoSaveZones(updatedZones); // Autoguardar
        return updatedZones;
      });
    });

    // Evento de eliminación por botón de Geoman
    map.on('pm:remove', (e) => {
      setZonas(prev => {
        const updated = prev.filter(zona => zona.layer !== e.layer);
        autoSaveZones(updated);
        return updated;
      });
    });

    map.on('click', async (e) => {
      if (showSimulator) {
        const { lat, lng } = e.latlng;
        setPuntoSeleccionado({ lat, lng });
        setConsultando(true);
        setResultadoCosto('Consultando...');
        
        try {
          // Pass the current state from the ref/closure via a trick, but here we can just use `zonas` 
          // Wait, closure in useEffect will have old `zonas`. So we need to update this event, or use a ref for `zonas`.
          // Let's use `zonas` from dependency. Actually, it's better to avoid redefining `map.on('click')`.
        } catch (error) {
          setResultadoCosto('Error al consultar el costo.');
        } finally {
          setConsultando(false);
        }
      }
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isOpen]);

  // Handle simulator separately to access latest state
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    
    const clickHandler = async (e) => {
      if (showSimulator) {
        const { lat, lng } = e.latlng;
        setPuntoSeleccionado({ lat, lng });
        setConsultando(true);
        setResultadoCosto('Consultando...');
        
        try {
          const respuesta = await obtenerCostoEndpoint(lat, lng, zonas);
          setResultadoCosto(respuesta.mensaje);
        } catch (error) {
          setResultadoCosto('Error al consultar el costo.');
        } finally {
          setConsultando(false);
        }
      }
    };

    map.on('click', clickHandler);
    return () => map.off('click', clickHandler);
  }, [showSimulator, zonas]);

  const startDrawingPolygon = () => {
    if (mapRef.current) {
      mapRef.current.pm.enableDraw('Polygon', {
        snappable: true,
        snapDistance: 20
      });
    }
  };

  const eliminarZona = (id) => {
    if (editingZoneId === id) setEditingZoneId(null);
    setZonas(prev => {
      const zonaAEliminar = prev.find(z => z.id === id);
      if (zonaAEliminar && mapRef.current && zonaAEliminar.layer) {
        mapRef.current.removeLayer(zonaAEliminar.layer);
      }
      const updated = prev.filter(z => z.id !== id);
      autoSaveZones(updated);
      return updated;
    });
  };

  const toggleEditMode = (zona) => {
    if (editingZoneId === zona.id) {
      if (zona.layer) {
        zona.layer.pm.disable();
        setZonas(prev => {
          const updated = prev.map(z => z.id === zona.id ? { ...z, geojson: z.layer.toGeoJSON().geometry } : z);
          autoSaveZones(updated);
          return updated;
        });
      }
      setEditingZoneId(null);
    } else {
      if (editingZoneId) {
        const previousZone = zonas.find(z => z.id === editingZoneId);
        if (previousZone && previousZone.layer) {
          previousZone.layer.pm.disable();
        }
      }
      
      if (zona.layer) {
        zona.layer.pm.enable();
      }
      setEditingZoneId(zona.id);
    }
  };

  const actualizarZona = (id, field, value) => {
    setZonas(prev => {
      const updated = prev.map(zona => {
        if (zona.id === id) {
          const newZona = { ...zona, [field]: field === 'price' ? parseFloat(value) || 0 : value };
          if (newZona.layer) {
            newZona.layer.bindPopup(`<b>${newZona.name}</b><br>Envío: $${newZona.price.toFixed(2)}`);
          }
          return newZona;
        }
        return zona;
      });
      // Use debounce for auto-save text inputs if we want, but calling directly is fine for small objects
      autoSaveZones(updated);
      return updated;
    });
  };

  const exportarZonas = () => {
    const featureCollection = {
      type: 'FeatureCollection',
      features: zonas.map(zona => ({
        type: 'Feature',
        geometry: zona.geojson,
        properties: {
          id: zona.id,
          nombre: zona.name,
          precio_envio: zona.price
        }
      }))
    };
    const dataStr = JSON.stringify(featureCollection, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zonas_envio_${new Date().toISOString()}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importarZonas = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const geojson = JSON.parse(e.target.result);
        if (geojson.type === 'FeatureCollection' && geojson.features) {
          const nuevasZonas = [];
          geojson.features.forEach((feature, idx) => {
            if (feature.geometry && feature.geometry.type === 'Polygon') {
              nuevasZonas.push({
                id: generateUniqueId(),
                name: feature.properties?.nombre || `Zona Importada ${idx + 1}`,
                price: feature.properties?.precio_envio || 5,
                geojson: feature.geometry,
                layer: null
              });
            }
          });
          setZonas(prev => {
            const updated = [...prev, ...nuevasZonas];
            autoSaveZones(updated);
            return updated;
          });
        }
      } catch (error) {
        alert('Error al importar el archivo GeoJSON');
      }
    };
    reader.readAsText(file);
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="delivery-zones-overlay">
      <div className="delivery-zones-modal">
        <div className="delivery-zones-modal-header">
          <div className="delivery-zones-modal-title">
            <MapPin size={20} />
            <h2>Configurar zonas de envío</h2>
            <span style={{ fontSize: '12px', background: '#dcfce7', color: '#166534', padding: '4px 8px', borderRadius: '12px', marginLeft: '12px', fontWeight: '500' }}>
              Autoguardado activado
            </span>
          </div>
          <button className="delivery-zones-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="delivery-zones-modal-content">
          <div className="delivery-zones-map-container">
            <div ref={mapContainerRef} className="delivery-zones-map"></div>
          </div>

          <div className="delivery-zones-sidebar">
            <div className="delivery-zones-simulator">
              <div className="delivery-zones-simulator-header">
                <h3>💰 Simular costo de envío</h3>
                <label className="delivery-zones-switch">
                  <input 
                    type="checkbox" 
                    checked={showSimulator} 
                    onChange={(e) => {
                      setShowSimulator(e.target.checked);
                      if (!e.target.checked) {
                        setPuntoSeleccionado(null);
                        setResultadoCosto('');
                      }
                    }}
                  />
                  <span className="delivery-zones-switch-slider"></span>
                </label>
              </div>
              {showSimulator && (
                <div className="delivery-zones-simulator-body">
                  <p className="delivery-zones-simulator-hint">
                    🖱️ Haz clic en el mapa para designar una ubicación
                  </p>
                  {puntoSeleccionado && (
                    <div className="delivery-zones-simulator-point">
                      📍 Lat: {puntoSeleccionado.lat.toFixed(5)}<br />
                      Lng: {puntoSeleccionado.lng.toFixed(5)}
                    </div>
                  )}
                  {consultando && (
                    <div className="delivery-zones-simulator-loading">Consultando...</div>
                  )}
                  {resultadoCosto && !consultando && (
                    <div className={`delivery-zones-simulator-result ${resultadoCosto.includes('❌') ? 'error' : 'success'}`}>
                      {resultadoCosto}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="delivery-zones-list-container">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h3 style={{ margin: 0 }}>📦 Zonas configuradas ({zonas.length})</h3>
                <button 
                  onClick={startDrawingPolygon}
                  className="delivery-zones-btn delivery-zones-btn-primary"
                  style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                >
                  + Agregar polígono
                </button>
              </div>
              
              <div className="delivery-zones-list">
                {zonas.length === 0 && (
                  <div className="delivery-zones-empty">
                    <AlertCircle size={32} />
                    <p>No hay zonas. Usa el botón de polígono en el mapa para dibujar.</p>
                  </div>
                )}
                {zonas.map(zona => (
                  <div key={zona.id} className="delivery-zones-list-item">
                    <div className="delivery-zones-list-item-info">
                      <input
                        type="text"
                        value={zona.name}
                        onChange={(e) => actualizarZona(zona.id, 'name', e.target.value)}
                        className="delivery-zones-zone-name"
                        placeholder="Nombre"
                      />
                      <div className="delivery-zones-price-wrapper">
                        <input
                          type="number"
                          step="0.5"
                          value={zona.price}
                          onChange={(e) => actualizarZona(zona.id, 'price', e.target.value)}
                          className="delivery-zones-zone-price"
                        />
                        <span>USD</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => toggleEditMode(zona)}
                        className={`delivery-zones-delete-btn`}
                        title={editingZoneId === zona.id ? "Terminar edición" : "Editar forma"}
                        style={{ color: editingZoneId === zona.id ? '#2ecc71' : '#f39c12' }}
                      >
                        {editingZoneId === zona.id ? <Check size={16} /> : <Edit2 size={16} />}
                      </button>
                      <button
                        onClick={() => eliminarZona(zona.id)}
                        className="delivery-zones-delete-btn"
                        title="Eliminar zona"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="delivery-zones-actions">
              <div className="delivery-zones-import-export">
                <button onClick={exportarZonas} className="delivery-zones-btn delivery-zones-btn-secondary">
                  <Download size={16} /> Exportar
                </button>
                <label className="delivery-zones-btn delivery-zones-btn-secondary">
                  📂 Importar
                  <input
                    type="file"
                    accept=".geojson,.json"
                    onChange={importarZonas}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
              <div className="delivery-zones-save-buttons">
                <button onClick={onClose} className="delivery-zones-btn delivery-zones-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DeliveryZonesModal;
