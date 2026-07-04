import React, { useState, useEffect } from 'react';
import { Store, Clock, Link as LinkIcon, Edit2, CheckCircle2 } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import AddressEditor from '../Orders/AddressEditor';
import './BusinessConfigPage.css';

export default function BusinessConfigPage() {
  const { settings, updateSettings } = useSettings();
  const [businessName, setBusinessName] = useState('SushiMathi Asian Kitchen');
  const [showAddressModal, setShowAddressModal] = useState(false);

  useEffect(() => {
    if (settings?.business_name) {
      setBusinessName(settings.business_name);
    }
  }, [settings]);

  const handleNameBlur = () => {
    if (businessName !== settings?.business_name) {
      updateSettings({ business_name: businessName });
    }
  };

  const mockOrderForAddress = {
    customer_address_street: settings?.business_address_street || '',
    customer_address_ext_num: settings?.business_address_ext_num || '',
    customer_address_int_num: settings?.business_address_int_num || '',
    customer_address_colonia: settings?.business_address_colonia || '',
    customer_address_city: settings?.business_address_city || '',
    customer_address_state: settings?.business_address_state || '',
    customer_address_zip: settings?.business_address_zip || '',
    customer_address_lat: settings?.business_address_lat || null,
    customer_address_lng: settings?.business_address_lng || null,
  };

  const handleSaveAddress = (updatedForm) => {
    const parts = [
      updatedForm.customer_address_street,
      updatedForm.customer_address_ext_num,
      updatedForm.customer_address_colonia,
      updatedForm.customer_address_city,
      updatedForm.customer_address_state,
      updatedForm.customer_address_zip
    ].filter(Boolean).join(', ');

    updateSettings({
      business_address: parts,
      business_address_street: updatedForm.customer_address_street,
      business_address_ext_num: updatedForm.customer_address_ext_num,
      business_address_int_num: updatedForm.customer_address_int_num,
      business_address_colonia: updatedForm.customer_address_colonia,
      business_address_city: updatedForm.customer_address_city,
      business_address_state: updatedForm.customer_address_state,
      business_address_zip: updatedForm.customer_address_zip,
      business_address_lat: updatedForm.customer_address_lat,
      business_address_lng: updatedForm.customer_address_lng,
    });
    setShowAddressModal(false);
  };

  return (
    <div className="business-config-page">
      <h1 className="business-config-title">Información del negocio</h1>

      <div className="bc-card">
        <div className="bc-card-header">
          <Store className="bc-card-icon" size={20} />
          <h2>Información del negocio</h2>
        </div>
        <div className="bc-card-body">
          <div className="bc-field-row">
            <label>Nombre de la Empresa</label>
            <div className="bc-input-wrapper">
              <input 
                type="text" 
                value={businessName} 
                onChange={e => setBusinessName(e.target.value)}
                onBlur={handleNameBlur}
                className="bc-input" 
              />
            </div>
          </div>
          
          <div className="bc-field-row">
            <label>WhatsApp para pedidos</label>
            <div className="bc-input-wrapper input-with-prefix">
              <div className="prefix-flag">
                <span>🇲🇽</span>
                <span className="prefix-arrow">▾</span>
              </div>
              <input type="text" defaultValue="+52 9824339810" className="bc-input" />
            </div>
          </div>

          <div className="bc-field-row address-row">
            <label>Dirección</label>
            <div className="address-content">
              <div className="address-display">
                <CheckCircle2 size={16} className="text-success" />
                <span className="address-text">{settings?.business_address || 'Sin dirección configurada'}</span>
                <button className="edit-btn" onClick={() => setShowAddressModal(true)}>
                  <Edit2 size={14} /> Editar
                </button>
              </div>
              <label className="checkbox-label">
                <input type="checkbox" />
                <span>No mostrar la dirección del negocio en el menú digital</span>
              </label>
            </div>
          </div>

          <div className="bc-field-row">
            <label>Moneda</label>
            <div className="bc-input-wrapper">
              <select className="bc-input" defaultValue="MXN">
                <option value="MXN">MXN</option>
              </select>
            </div>
          </div>

          <div className="bc-field-row">
            <label>Idioma</label>
            <div className="bc-input-wrapper">
              <select className="bc-input" defaultValue="Spanish">
                <option value="Spanish">Spanish</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="bc-card">
        <div className="bc-card-header">
          <Clock className="bc-card-icon" size={20} />
          <h2>Horario de atención</h2>
        </div>
        <div className="bc-card-body">
          <div className="bc-field-row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <label>Horarios</label>
            <div className="hours-display">
              <Clock size={16} />
              <span>Horario de atención específico</span>
              <button className="edit-btn">
                <Edit2 size={14} /> Editar
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bc-card">
        <div className="bc-card-header">
          <LinkIcon className="bc-card-icon" size={20} />
          <h2>Enlaces y código QR de tu Menú</h2>
        </div>
        <div className="bc-card-body">
          <button className="link-qr-btn">Ir a enlace y código QR</button>
        </div>
      </div>


      {showAddressModal && (
        <AddressEditor
          order={mockOrderForAddress}
          onSave={handleSaveAddress}
          onClose={() => setShowAddressModal(false)}
        />
      )}
    </div>
  );
}
