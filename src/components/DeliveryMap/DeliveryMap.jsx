import React, { useEffect, useState, useCallback, useRef } from 'react';
import { GoogleMap } from '@react-google-maps/api';
import { LocateFixed } from 'lucide-react';
import './DeliveryMap.css';

export default function DeliveryMap({ 
  initialLat = 19.3512, // Default (can be overwritten by store settings)
  initialLng = -90.7226, 
  centerLat,
  centerLng,
  onLocationChange 
}) {
  const mapRef = useRef(null);
  const [mapCenter, setMapCenter] = useState({ lat: initialLat, lng: initialLng });
  const [isDragging, setIsDragging] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);

  const onLoad = useCallback((map) => {
    mapRef.current = map;
    const startLat = centerLat !== undefined ? centerLat : initialLat;
    const startLng = centerLng !== undefined ? centerLng : initialLng;
    handleReverseGeocode(startLat, startLng);
  }, [initialLat, initialLng, centerLat, centerLng]);

  const onUnmount = useCallback(() => {
    mapRef.current = null;
  }, []);

  useEffect(() => {
    if (centerLat !== undefined && centerLng !== undefined) {
      setMapCenter({ lat: centerLat, lng: centerLng });
      if (mapRef.current) {
        mapRef.current.panTo({ lat: centerLat, lng: centerLng });
      }
      handleReverseGeocode(centerLat, centerLng);
    }
  }, [centerLat, centerLng]);

  const handleReverseGeocode = (lat, lng) => {
    setIsGeocoding(true);
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === 'OK' && results[0]) {
        const place = results[0];
        let street = '';
        let colonia = '';
        let city = '';

        place.address_components.forEach(comp => {
          const types = comp.types;
          if (types.includes('route')) street = comp.long_name;
          if (types.includes('sublocality') || types.includes('neighborhood')) colonia = comp.long_name;
          if (types.includes('locality')) city = comp.long_name;
        });

        const addressString = [street, colonia, city].filter(Boolean).join(', ');
        onLocationChange({ lat, lng, addressString, raw: place });
      } else {
        onLocationChange({ lat, lng, addressString: '' });
      }
      setIsGeocoding(false);
    });
  };

  const onCenterChanged = () => {
    if (mapRef.current) {
      const center = mapRef.current.getCenter();
      setMapCenter({ lat: center.lat(), lng: center.lng() });
    }
  };

  const onDragStart = () => {
    setIsDragging(true);
  };

  const onIdle = () => {
    if (isDragging && mapRef.current) {
      setIsDragging(false);
      const center = mapRef.current.getCenter();
      handleReverseGeocode(center.lat(), center.lng());
    }
  };

  const centerOnGPS = () => {
    if (!navigator.geolocation) return;
    setIsGeocoding(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMapCenter({ lat, lng });
        if (mapRef.current) {
          mapRef.current.panTo({ lat, lng });
          mapRef.current.setZoom(17);
        }
        handleReverseGeocode(lat, lng);
      },
      (err) => {
        console.error("GPS Error", err);
        setIsGeocoding(false);
        alert('No pudimos acceder a tu ubicación. Verifica los permisos de tu navegador.');
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  return (
    <div className="delivery-map-container" style={{ position: 'relative', width: '100%', height: '100%', minHeight: '250px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden' }}>
      <GoogleMap
        mapContainerStyle={{ width: '100%', height: '100%' }}
        center={mapCenter}
        zoom={16}
        onLoad={onLoad}
        onUnmount={onUnmount}
        onDragStart={onDragStart}
        onIdle={onIdle}
        options={{
          disableDefaultUI: true,
          zoomControl: true,
        }}
      />
      
      {/* Center Fixed Pin */}
      <div className={`delivery-map-center-pin ${isDragging ? 'is-dragging' : ''}`} style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -100%)', // align bottom tip of pin to center
        zIndex: 10,
        transition: 'transform 0.1s ease',
        pointerEvents: 'none'
      }}>
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="#ea580c" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3" fill="#ffffff"></circle>
        </svg>
      </div>

      {/* GPS Button */}
      <div className="delivery-map-gps-btn" onClick={centerOnGPS} title="Mi ubicación" style={{
        position: 'absolute',
        bottom: '10px',
        right: '10px',
        backgroundColor: 'white',
        borderRadius: '50%',
        width: '40px',
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
        cursor: 'pointer',
        zIndex: 10
      }}>
        <LocateFixed size={20} color="#4285F4" />
      </div>

      {/* Loading overlay */}
      {isGeocoding && (
        <div className="delivery-map-loading-overlay" style={{
          position: 'absolute',
          top: '10px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'rgba(0,0,0,0.7)',
          color: 'white',
          padding: '4px 12px',
          borderRadius: '12px',
          fontSize: '12px',
          zIndex: 10
        }}>
          Buscando dirección...
        </div>
      )}
    </div>
  );
}
