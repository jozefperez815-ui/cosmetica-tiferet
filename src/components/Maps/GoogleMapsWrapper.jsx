import React from 'react';
import { useJsApiLoader } from '@react-google-maps/api';

const libraries = ['places', 'drawing', 'geometry'];

export default function GoogleMapsWrapper({ children }) {
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries,
    language: 'es',
    region: 'MX'
  });

  if (loadError) {
    return <div style={{ padding: '1rem', color: 'red' }}>Error cargando Google Maps. Verifique su API Key.</div>;
  }

  if (!isLoaded) {
    return <div style={{ padding: '1rem' }}>Cargando mapas...</div>;
  }

  return <>{children}</>;
}
