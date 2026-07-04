import { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';
import './MapboxAutocomplete.css';

export default function MapboxAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = "Busca una dirección...",
  proximity = null // { lat, lng }
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  // Debounce search
  useEffect(() => {
    const token = import.meta.env.VITE_MAPBOX_TOKEN;
    if (!token) {
      console.warn('VITE_MAPBOX_TOKEN no encontrado en .env');
      return;
    }

    if (!value || value.length < 5) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        let url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json?access_token=${token}&autocomplete=true&limit=5&country=mx`;
        
        if (proximity && proximity.lat && proximity.lng) {
          url += `&proximity=${proximity.lng},${proximity.lat}`;
        }

        const res = await fetch(url);
        const data = await res.json();
        
        if (data.features) {
          setSuggestions(data.features);
          setShowDropdown(true);
        }
      } catch (err) {
        console.error('Error fetching Mapbox:', err);
      } finally {
        setIsSearching(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [value, proximity]);

  const handleSelect = (feat) => {
    setShowDropdown(false);
    onSelect(feat.place_name, feat.center, feat); // center is [lng, lat]
  };

  return (
    <div className="mapbox-autocomplete-wrapper" ref={wrapperRef}>
      <div className="mapbox-input-container">
        <Search size={16} className="mapbox-search-icon" />
        <input
          type="text"
          className="mapbox-autocomplete-input"
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setShowDropdown(true);
          }}
        />
        {isSearching && <span className="mapbox-loading-indicator">...</span>}
      </div>
      
      {showDropdown && suggestions.length > 0 && (
        <ul className="mapbox-autocomplete-list">
          {suggestions.map((feat) => (
            <li key={feat.id} onClick={() => handleSelect(feat)}>
              <MapPin size={16} className="mapbox-result-icon" />
              <div className="mapbox-result-text">
                <div className="mapbox-result-main">
                  {feat.text} {feat.address ? feat.address : ''}
                </div>
                <div className="mapbox-result-context">
                  {feat.context ? feat.context.map(c => c.text).join(', ') : feat.place_name}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
