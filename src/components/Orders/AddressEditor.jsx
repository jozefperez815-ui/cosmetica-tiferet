/**
 * ========================================================
 * AddressEditor - Modal para editar dirección de entrega
 * ========================================================
 * 
 * Campos: calle, número ext/int, colonia, ciudad, estado,
 * CP, notas, y distintivos/referencias de la casa.
 * 
 * Integración: Autocompletado de Google Maps y Mapa Interactivo.
 * ========================================================
 */

import { useState, useEffect, useRef } from 'react';
import { MapPin, X, Navigation, Landmark, ExternalLink, Save, Locate } from 'lucide-react';
import { GoogleMap, Marker } from '@react-google-maps/api';
import GoogleAutocompleteInput from '../Maps/GoogleAutocompleteInput';
import './AddressEditor.css';

const DEFAULT_CENTER = { lat: 19.432608, lng: -99.133209 }; // CDMX by default

export default function AddressEditor({ order, onSave, onClose }) {
  const [form, setForm] = useState({
    customer_address_street: '',
    customer_address_ext_num: '',
    customer_address_int_num: '',
    customer_address_colonia: '',
    customer_address_city: '',
    customer_address_state: '',
    customer_address_zip: '',
    customer_address_notes: '',
    customer_address_landmarks: '',
    customer_address_lat: null,
    customer_address_lng: null,
  });

  const [gpsLoading, setGpsLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  
  const autocompleteRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (order) {
      setForm({
        customer_address_street: order.customer_address_street || '',
        customer_address_ext_num: order.customer_address_ext_num || '',
        customer_address_int_num: order.customer_address_int_num || '',
        customer_address_colonia: order.customer_address_colonia || '',
        customer_address_city: order.customer_address_city || '',
        customer_address_state: order.customer_address_state || '',
        customer_address_zip: order.customer_address_zip || '',
        customer_address_notes: order.customer_address_notes || '',
        customer_address_landmarks: order.customer_address_landmarks || '',
        customer_address_lat: order.customer_address_lat || null,
        customer_address_lng: order.customer_address_lng || null,
      });

      if (order.customer_address_lat && order.customer_address_lng) {
        setMapCenter({ lat: order.customer_address_lat, lng: order.customer_address_lng });
      }
    }
  }, [order]);

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  // ----------------------------------------------------
  // GOOGLE MAPS: Autocomplete Logic
  // ----------------------------------------------------

  const onPlaceSelected = (place) => {
    if (!place.geometry) {
      console.log("No details available for input: '" + place.name + "'");
      return;
    }

    const lat = place.geometry.location.lat();
    const lng = place.geometry.location.lng();
    setMapCenter({ lat, lng });

    let street = '';
    let streetNum = '';
    let colonia = '';
    let city = '';
    let state = '';
    let zip = '';

    if (place.address_components) {
      place.address_components.forEach(comp => {
        const types = comp.types;
        if (types.includes('route')) street = comp.long_name;
        if (types.includes('street_number')) streetNum = comp.long_name;
        if (types.includes('sublocality') || types.includes('neighborhood')) colonia = comp.long_name;
        if (types.includes('locality')) city = comp.long_name;
        if (types.includes('administrative_area_level_1')) state = comp.long_name;
        if (types.includes('postal_code')) zip = comp.long_name;
      });
    }

    setForm(prev => ({
      ...prev,
      customer_address_lat: lat,
      customer_address_lng: lng,
      customer_address_street: street || place.name || prev.customer_address_street,
      customer_address_ext_num: streetNum || prev.customer_address_ext_num,
      customer_address_colonia: colonia || prev.customer_address_colonia,
      customer_address_city: city || prev.customer_address_city,
      customer_address_state: state || prev.customer_address_state,
      customer_address_zip: zip || prev.customer_address_zip,
    }));
  };

  // ----------------------------------------------------
  // GOOGLE MAPS: Reverse Geocoding
  // ----------------------------------------------------
  const reverseGeocode = (lat, lng) => {
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === 'OK' && results[0]) {
        const place = results[0];
        let street = '';
        let streetNum = '';
        let colonia = '';
        let city = '';
        let state = '';
        let zip = '';

        place.address_components.forEach(comp => {
          const types = comp.types;
          if (types.includes('route')) street = comp.long_name;
          if (types.includes('street_number')) streetNum = comp.long_name;
          if (types.includes('sublocality') || types.includes('neighborhood')) colonia = comp.long_name;
          if (types.includes('locality')) city = comp.long_name;
          if (types.includes('administrative_area_level_1')) state = comp.long_name;
          if (types.includes('postal_code')) zip = comp.long_name;
        });

        setForm(prev => ({
          ...prev,
          customer_address_street: street || prev.customer_address_street,
          customer_address_ext_num: streetNum || prev.customer_address_ext_num,
          customer_address_colonia: colonia || prev.customer_address_colonia,
          customer_address_city: city || prev.customer_address_city,
          customer_address_state: state || prev.customer_address_state,
          customer_address_zip: zip || prev.customer_address_zip,
        }));
      }
    });
  };

  const handleMarkerDragEnd = (e) => {
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    handleChange('customer_address_lat', lat);
    handleChange('customer_address_lng', lng);
    setMapCenter({ lat, lng });
    reverseGeocode(lat, lng);
  };

  const handleMapClick = (e) => {
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    handleChange('customer_address_lat', lat);
    handleChange('customer_address_lng', lng);
    setMapCenter({ lat, lng });
    reverseGeocode(lat, lng);
  };

  const handleGPS = () => {
    if (!navigator.geolocation) {
      alert('Tu navegador no soporta geolocalización');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        handleChange('customer_address_lat', lat);
        handleChange('customer_address_lng', lng);
        setMapCenter({ lat, lng });
        reverseGeocode(lat, lng);
        setGpsLoading(false);
      },
      (err) => {
        console.error('Error GPS:', err);
        alert('No se pudo obtener la ubicación. Verifica los permisos.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async () => {
    onSave(form);
  };

  // Build Google Maps URL
  const getGoogleMapsUrl = () => {
    if (form.customer_address_lat && form.customer_address_lng) {
      return `https://www.google.com/maps?q=${form.customer_address_lat},${form.customer_address_lng}`;
    }
    const parts = [
      form.customer_address_street,
      form.customer_address_ext_num ? `#${form.customer_address_ext_num}` : '',
      form.customer_address_colonia,
      form.customer_address_city,
      form.customer_address_state,
      form.customer_address_zip,
    ].filter(Boolean).join(', ');
    if (parts) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts)}`;
    }
    return null;
  };

  const mapsUrl = getGoogleMapsUrl();

  return (
    <div className="address-modal-overlay" onClick={onClose}>
      <div className="address-modal" onClick={e => e.stopPropagation()}>
        <div className="address-modal__header">
          <h2 className="address-modal__title">
            <MapPin size={18} /> Dirección de entrega
          </h2>
          <button className="address-modal__close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="address-modal__body">
          {/* Autocomplete Google */}
          <div className="address-modal__group" style={{ marginBottom: '16px' }}>
            <label className="address-modal__label">Buscar dirección (Autocompletado de Google)</label>
            <GoogleAutocompleteInput
              onPlaceSelected={onPlaceSelected}
              placeholder="Escribe la calle, colonia o lugar para buscar..."
              className="address-modal__input"
            />
          </div>

          {/* Interactive Map */}
          <div className="address-modal__map-container" style={{ height: '200px', marginBottom: '16px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #ccc', position: 'relative' }}>
            <GoogleMap
              mapContainerStyle={{ width: '100%', height: '100%' }}
              center={mapCenter}
              zoom={15}
              onClick={handleMapClick}
              options={{
                streetViewControl: false,
                mapTypeControl: false,
                fullscreenControl: false
              }}
            >
              {form.customer_address_lat && form.customer_address_lng && (
                <Marker
                  position={{ lat: form.customer_address_lat, lng: form.customer_address_lng }}
                  draggable={true}
                  onDragEnd={handleMarkerDragEnd}
                  animation={window.google?.maps?.Animation?.DROP}
                />
              )}
            </GoogleMap>
            <button
              className="address-modal__gps-btn-map"
              onClick={handleGPS}
              disabled={gpsLoading}
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                backgroundColor: 'white',
                border: 'none',
                padding: '8px 12px',
                borderRadius: '4px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 'bold',
                zIndex: 10
              }}
            >
              <Locate size={16} color="#4285F4" />
              {gpsLoading ? 'Ubicando...' : 'Mi Ubicación'}
            </button>
          </div>

          {/* Street */}
          <div className="address-modal__group">
            <label className="address-modal__label">Calle</label>
            <input
              className="address-modal__input"
              placeholder="Ej: Calle 18, Av. Independencia..."
              value={form.customer_address_street}
              onChange={e => handleChange('customer_address_street', e.target.value)}
            />
          </div>

          {/* Ext + Int Number */}
          <div className="address-modal__row">
            <div className="address-modal__group">
              <label className="address-modal__label">Número exterior</label>
              <input
                className="address-modal__input"
                placeholder="Ej: 42, S/N..."
                value={form.customer_address_ext_num}
                onChange={e => handleChange('customer_address_ext_num', e.target.value)}
              />
            </div>
            <div className="address-modal__group">
              <label className="address-modal__label">Número interior</label>
              <input
                className="address-modal__input"
                placeholder="Ej: Depto 3, Local B..."
                value={form.customer_address_int_num}
                onChange={e => handleChange('customer_address_int_num', e.target.value)}
              />
            </div>
          </div>

          {/* Colonia */}
          <div className="address-modal__group">
            <label className="address-modal__label">Colonia / Fraccionamiento</label>
            <input
              className="address-modal__input"
              placeholder="Ej: Col. Centro, Fracc. Los Olivos..."
              value={form.customer_address_colonia}
              onChange={e => handleChange('customer_address_colonia', e.target.value)}
            />
          </div>

          {/* City + State + ZIP */}
          <div className="address-modal__row address-modal__row--3">
            <div className="address-modal__group">
              <label className="address-modal__label">Ciudad / Municipio</label>
              <input
                className="address-modal__input"
                placeholder="Ej: Champotón"
                value={form.customer_address_city}
                onChange={e => handleChange('customer_address_city', e.target.value)}
              />
            </div>
            <div className="address-modal__group">
              <label className="address-modal__label">Estado</label>
              <input
                className="address-modal__input"
                placeholder="Ej: Campeche"
                value={form.customer_address_state}
                onChange={e => handleChange('customer_address_state', e.target.value)}
              />
            </div>
            <div className="address-modal__group">
              <label className="address-modal__label">C.P.</label>
              <input
                className="address-modal__input"
                placeholder="Ej: 24400"
                value={form.customer_address_zip}
                onChange={e => handleChange('customer_address_zip', e.target.value)}
              />
            </div>
          </div>

          {/* Landmarks (Distintivos) */}
          <div className="address-modal__landmarks">
            <div className="address-modal__landmarks-title">
              <Landmark size={14} /> Distintivos / Referencias de la casa
            </div>
            <textarea
              className="address-modal__textarea"
              placeholder="Describe cómo encontrar la casa: color, portón, algo que la identifique..."
              value={form.customer_address_landmarks}
              onChange={e => handleChange('customer_address_landmarks', e.target.value)}
            />
            <div className="address-modal__landmarks-examples">
              Ejemplos: "Casa blanca con portón negro", "Junto a la tienda OXXO",
              "2do piso, escaleras a la derecha", "Frente al parque"
            </div>
          </div>

          {/* Notes */}
          <div className="address-modal__group" style={{ marginTop: 14 }}>
            <label className="address-modal__label address-modal__notes-label">
              Notas adicionales de entrega
            </label>
            <input
              className="address-modal__input"
              placeholder="Instrucciones especiales: tocar timbre, dejar en recepción..."
              value={form.customer_address_notes}
              onChange={e => handleChange('customer_address_notes', e.target.value)}
            />
          </div>
        </div>

        <div className="address-modal__footer">
          <div>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="address-modal__maps-link"
              >
                <ExternalLink size={14} /> Ver en Google Maps
              </a>
            )}
          </div>
          <div className="address-modal__actions">
            <button className="address-modal__btn address-modal__btn--outline" onClick={onClose}>
              Cancelar
            </button>
            <button className="address-modal__btn address-modal__btn--primary" onClick={handleSave}>
              <Save size={14} /> Guardar dirección
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
