import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';

export default function GoogleAutocompleteInput({ 
  onPlaceSelected, 
  placeholder = "Escribe una dirección...",
  className = ""
}) {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const sessionTokenRef = useRef(null);

  useEffect(() => {
    async function initToken() {
      if (window.google && window.google.maps) {
        const { AutocompleteSessionToken } = await window.google.maps.importLibrary("places");
        sessionTokenRef.current = new AutocompleteSessionToken();
      }
    }
    initToken();
  }, []);

  // Cerrar dropdown al hacer click afuera
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchPredictions = async (input) => {
    if (!input || !window.google) {
      setPredictions([]);
      return;
    }

    try {
      const { AutocompleteSuggestion } = await window.google.maps.importLibrary("places");
      const request = {
        input,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['mx']
      };
      
      const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      setPredictions(suggestions || []);
      setIsOpen(true);
    } catch (err) {
      console.error("Error fetching suggestions:", err);
      setPredictions([]);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    if (val.length > 2) {
      fetchPredictions(val);
    } else {
      setPredictions([]);
      setIsOpen(false);
    }
  };

  const handleSelectPrediction = async (suggestion) => {
    try {
      const text = suggestion.placePrediction.text?.text || '';
      setQuery(text);
      setIsOpen(false);
      
      // Get the place object and fetch details
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['location', 'addressComponents', 'displayName', 'formattedAddress'] });
      
      // Map to the legacy structure expected by parent components
      const mappedPlace = {
        geometry: {
          location: {
            lat: () => place.location.lat(),
            lng: () => place.location.lng()
          }
        },
        name: place.displayName,
        address_components: (place.addressComponents || []).map(comp => ({
          long_name: comp.longText,
          short_name: comp.shortText,
          types: comp.types
        }))
      };
      
      onPlaceSelected(mappedPlace);
      
      // Reset session token for the next search
      const { AutocompleteSessionToken } = await window.google.maps.importLibrary("places");
      sessionTokenRef.current = new AutocompleteSessionToken();
      
    } catch (err) {
      console.error("Error getting place details:", err);
    }
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative' }}>
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          placeholder={placeholder}
          className={className}
          style={{ width: '100%', paddingLeft: '35px', boxSizing: 'border-box' }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
        />
        <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
      </div>

      {isOpen && predictions.length > 0 && (
        <ul style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          backgroundColor: 'white',
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          marginTop: '4px',
          maxHeight: '250px',
          overflowY: 'auto',
          zIndex: 50,
          listStyle: 'none',
          padding: 0
        }}>
          {predictions.map((pred, i) => {
            const prediction = pred.placePrediction;
            if (!prediction) return null;
            
            return (
              <li 
                key={prediction.placeId || i}
                onClick={() => handleSelectPrediction(pred)}
                style={{
                  padding: '10px 12px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '14px'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
              >
                <MapPin size={16} color="#64748b" style={{ flexShrink: 0 }} />
                <div>
                  <strong style={{ color: '#0f172a', display: 'block' }}>{prediction.mainText?.text || prediction.text?.text}</strong>
                  {prediction.secondaryText?.text && (
                    <span style={{ color: '#64748b', fontSize: '12px' }}>{prediction.secondaryText.text}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
