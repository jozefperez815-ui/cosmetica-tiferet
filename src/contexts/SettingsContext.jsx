import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';

const SettingsContext = createContext();

export function useSettings() {
  return useContext(SettingsContext);
}

// Helper para obtener el store_id
const getStoreId = () => {
  try {
    const sessionStr = localStorage.getItem('pos_session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      return session.id;
    }
  } catch (e) {}
  return 'default'; // fallback
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchSettings = async () => {
    try {
      const storeId = getStoreId();
      const { data, error } = await supabase
        .from('settings')
        .select('key, value')
        .eq('store_id', storeId);

      if (!error && data) {
        // Convert array of {key, value} to flat object
        const settingsObj = {};
        data.forEach(item => {
          settingsObj[item.key] = item.value;
        });
        setSettings(settingsObj);
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const updateSettings = async (newSettings) => {
    try {
      const storeId = getStoreId();
      // Prepare array of items to upsert
      const itemsToUpsert = Object.entries(newSettings).map(([k, v]) => ({
        store_id: storeId,
        key: k,
        value: typeof v === 'object' ? JSON.stringify(v) : String(v)
      }));

      const { error } = await supabase
        .from('settings')
        .upsert(itemsToUpsert, { onConflict: 'store_id, key' });

      if (!error) {
        setSettings(prev => ({ ...prev, ...newSettings }));
        return true;
      }
      console.error('Supabase error updating settings:', error);
      return false;
    } catch (err) {
      console.error('Error updating settings:', err);
      return false;
    }
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}
