import React, { useState, useEffect } from 'react';
import { FileText, TrendingUp, Truck, MapPin, Edit2, ChevronDown, Save, X, Download, Trash2 } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import './OrderConfigPage.css';
import DeliveryZonesModal from './DeliveryZonesModal';

export default function OrderConfigPage() {
  const { settings, updateSettings, loading } = useSettings();
  const [acceptOrders, setAcceptOrders] = useState(true);
  const [receiveFrom, setReceiveFrom] = useState('beautyandclean_whatsapp');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [orderStatus, setOrderStatus] = useState('pendientes');
  const [increaseCart, setIncreaseCart] = useState(true);
  const [delivery, setDelivery] = useState(true);
  
  // Notificaciones
  const [notificationSound, setNotificationSound] = useState('doorbell');
  const [notificationVolume, setNotificationVolume] = useState(0.5);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Estado para el modal de zonas de envío
  const [showZonesModal, setShowZonesModal] = useState(false);
  const [deliveryZones, setDeliveryZones] = useState([]);

  // Sonidos disponibles
  const SOUND_OPTIONS = [
    { id: 'doorbell', name: 'Timbre de puerta', url: 'https://actions.google.com/sounds/v1/doors/doorbell_ring.ogg' },
    { id: 'beep', name: 'Bip corto', url: 'https://actions.google.com/sounds/v1/alarms/beep_short.ogg' },
    { id: 'chime', name: 'Campana de servicio', url: 'https://actions.google.com/sounds/v1/cartoon/woodblock_or_metal_chime.ogg' }
  ];

  // Reproducir sonido de prueba
  const playTestSound = (soundId, volume) => {
    const sound = SOUND_OPTIONS.find(s => s.id === soundId);
    if (sound) {
      const audio = new Audio(sound.url);
      audio.volume = volume;
      audio.play().catch(e => console.log('Audio play error', e));
    }
  };

  // Load settings from context
  useEffect(() => {
    if (!loading && Object.keys(settings).length > 0) {
      if (settings.whatsapp_phone) setPhoneNumber(settings.whatsapp_phone);
      if (settings.accept_orders !== undefined) setAcceptOrders(settings.accept_orders === 'true');
      if (settings.receive_from) setReceiveFrom(settings.receive_from);
      if (settings.order_status) setOrderStatus(settings.order_status);
      if (settings.increase_cart !== undefined) setIncreaseCart(settings.increase_cart === 'true');
      if (settings.delivery !== undefined) setDelivery(settings.delivery === 'true');
      
      if (settings.notification_sound) setNotificationSound(settings.notification_sound);
      if (settings.notification_volume) setNotificationVolume(parseFloat(settings.notification_volume));

      if (settings.delivery_zones) {
        try {
          setDeliveryZones(JSON.parse(settings.delivery_zones));
        } catch (e) {
          console.error('Error parsing delivery_zones', e);
        }
      }
    }
  }, [settings, loading]);

  const handleToggleOrders = async (newValue) => {
    setAcceptOrders(newValue);
    await updateSettings({ accept_orders: String(newValue) });
  };

  const handleSavePhone = async () => {
    await updateSettings({ whatsapp_phone: phoneNumber });
    setIsEditingPhone(false);
  };

  const handleSave = async (updatedZones = deliveryZones) => {
    setSaving(true);
    try {
      await updateSettings({
        whatsapp_phone: phoneNumber,
        accept_orders: String(acceptOrders),
        receive_from: receiveFrom,
        order_status: orderStatus,
        increase_cart: String(increaseCart),
        delivery: String(delivery),
        notification_sound: notificationSound,
        notification_volume: String(notificationVolume),
        delivery_zones: JSON.stringify(updatedZones),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Error guardando configuración:', err);
    } finally {
      setSaving(false);
    }
  };

  // Función para guardar zonas desde el modal
  const handleSaveZones = async (zones) => {
    setDeliveryZones(zones);
    await handleSave(zones); // Guarda en la API automáticamente
  };

  return (
    <div className="order-config-page">
      <div className="order-config__header">
        <h1 className="order-config__title">Configuración de pedidos</h1>
        <button
          className="order-config__save-btn"
          onClick={handleSave}
          disabled={saving}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 20px',
            background: saved ? '#22c55e' : 'var(--bg-white)',
            color: saved ? 'white' : 'var(--text-primary)',
            border: '1px solid var(--border-light)',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.875rem',
            transition: 'all 0.2s',
          }}
        >
          <Save size={16} />
          {saving ? 'Guardando...' : saved ? '¡Guardado!' : 'Guardar'}
        </button>
      </div>

      <div className="order-config__content">

        {/* CARD 1: Aceptar pedidos */}
        <div className="order-config-card">
          <div className="order-config-card__header">
            <div className="order-config-card__title-group">
              <FileText className="order-config-card__icon" size={20} />
              <h2 className="order-config-card__title">Aceptar pedidos</h2>
            </div>
            <div className="order-config-card__toggle-group">
              <span className="order-config-card__toggle-label">Aceptar pedidos</span>
              <label className="order-config-switch">
                <input
                  type="checkbox"
                  checked={acceptOrders}
                  onChange={(e) => handleToggleOrders(e.target.checked)}
                />
                <span className="order-config-switch-slider"></span>
              </label>
            </div>
          </div>

          <p className="order-config-card__description">
            Tus clientes acceden a tu menú digital (<a href="#" className="order-config-link">código QR o enlace</a>) para realizar pedidos
          </p>

          <div className="order-config-card__body">

            <div className="order-config-row">
              <div className="order-config-label">Recibir pedidos desde:</div>
              <div className="order-config-radios">
                <label className="order-config-radio">
                  <input
                    type="radio"
                    name="receiveFrom"
                    value="beautyandclean_whatsapp"
                    checked={receiveFrom === 'beautyandclean_whatsapp'}
                    onChange={(e) => setReceiveFrom(e.target.value)}
                  />
                  <span className="order-config-radio-custom"></span>
                  Beauty and Clean y WhatsApp
                </label>
                <label className="order-config-radio">
                  <input
                    type="radio"
                    name="receiveFrom"
                    value="beautyandclean"
                    checked={receiveFrom === 'beautyandclean'}
                    onChange={(e) => setReceiveFrom(e.target.value)}
                  />
                  <span className="order-config-radio-custom"></span>
                  Beauty and Clean
                </label>
              </div>
            </div>

            <div className="order-config-row">
              <div className="order-config-label">WhatsApp para pedidos</div>
              {isEditingPhone ? (
                <div className="order-config-input-group" style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', flex: 1, border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                    <div className="order-config-prefix" style={{ padding: '0 12px', background: '#f8fafc', borderRight: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', height: '100%' }}>
                      <span className="order-config-flag">🇲🇽</span>
                    </div>
                    <div className="order-config-country-code" style={{ padding: '0 8px', color: '#64748b', fontWeight: '500' }}>+52</div>
                    <input
                      type="text"
                      className="order-config-input"
                      style={{ border: 'none', flex: 1, padding: '10px 8px', outline: 'none' }}
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="9821234567"
                    />
                  </div>
                  <button
                    onClick={handleSavePhone}
                    style={{ background: '#10b981', color: 'white', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    Guardar
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: '500', color: '#1e293b' }}>
                    <span>🇲🇽</span>
                    <span style={{ color: '#64748b' }}>+52</span>
                    <span>{phoneNumber || 'No configurado'}</span>
                  </div>
                  <button
                    onClick={() => setIsEditingPhone(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'transparent', border: '1px solid #e2e8f0', color: '#3b82f6', padding: '6px 12px', borderRadius: '6px', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}
                  >
                    <Edit2 size={14} /> Editar
                  </button>
                </div>
              )}
            </div>

            <div className="order-config-row">
              <div className="order-config-label">Estado de ingreso de pedidos:</div>
              <div className="order-config-radios">
                <label className="order-config-radio">
                  <input
                    type="radio"
                    name="orderStatus"
                    value="pendientes"
                    checked={orderStatus === 'pendientes'}
                    onChange={(e) => setOrderStatus(e.target.value)}
                  />
                  <span className="order-config-radio-custom"></span>
                  Los pedidos ingresan al panel en estado "Pendiente"
                </label>
                <label className="order-config-radio">
                  <input
                    type="radio"
                    name="orderStatus"
                    value="preparacion"
                    checked={orderStatus === 'preparacion'}
                    onChange={(e) => setOrderStatus(e.target.value)}
                  />
                  <span className="order-config-radio-custom"></span>
                  Los pedidos ingresan al panel en estado "En preparación"
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 1.5: Notificaciones Sonoras */}
        <div className="order-config-card">
          <div className="order-config-card__header">
            <div className="order-config-card__title-group">
              <span style={{ fontSize: '20px' }}>🔔</span>
              <h2 className="order-config-card__title">Notificaciones de nuevos pedidos</h2>
            </div>
          </div>
          <p className="order-config-card__description">
            Configura el sonido que reproducirá el Punto de Venta cuando llegue un pedido nuevo en tiempo real.
          </p>

          <div className="order-config-card__body">
            <div className="order-config-row">
              <div className="order-config-label">Sonido de alerta:</div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <select
                  value={notificationSound}
                  onChange={(e) => {
                    setNotificationSound(e.target.value);
                    playTestSound(e.target.value, notificationVolume);
                  }}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'var(--bg-white)', flex: 1, maxWidth: '250px', outline: 'none' }}
                >
                  {SOUND_OPTIONS.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="none">Silenciado (Sin sonido)</option>
                </select>
                <button
                  type="button"
                  onClick={() => playTestSound(notificationSound, notificationVolume)}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 500 }}
                  disabled={notificationSound === 'none'}
                >
                  ▶️ Probar
                </button>
              </div>
            </div>

            <div className="order-config-row">
              <div className="order-config-label">Volumen ({Math.round(notificationVolume * 100)}%):</div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.1"
                value={notificationVolume}
                onChange={(e) => setNotificationVolume(parseFloat(e.target.value))}
                onMouseUp={() => playTestSound(notificationSound, notificationVolume)}
                style={{ width: '100%', maxWidth: '250px' }}
                disabled={notificationSound === 'none'}
              />
            </div>
          </div>
        </div>

        {/* CARD 2: Incrementa el carrito */}
        <div className="order-config-card">
          <div className="order-config-card__header">
            <div className="order-config-card__title-group">
              <TrendingUp className="order-config-card__icon" size={20} />
              <h2 className="order-config-card__title">Incrementa el carrito de tus clientes</h2>
              <span className="order-config-badge">Nuevo</span>
            </div>
            <div className="order-config-card__toggle-group">
              <label className="order-config-switch">
                <input
                  type="checkbox"
                  checked={increaseCart}
                  onChange={(e) => setIncreaseCart(e.target.checked)}
                />
                <span className="order-config-switch-slider"></span>
              </label>
            </div>
          </div>

          <p className="order-config-card__description">
            Aumenta tu ticket promedio, recomendando automáticamente productos adicionales en el carrito de compras.
          </p>
          <button className="order-config-link-button">Más información <ChevronDown size={14} style={{ marginLeft: 4 }} /></button>
        </div>

        {/* CARD 3: A domicilio */}
        <div className="order-config-card">
          <div className="order-config-card__header">
            <div className="order-config-card__title-group">
              <Truck className="order-config-card__icon" size={20} />
              <h2 className="order-config-card__title">A domicilio</h2>
            </div>
            <div className="order-config-card__toggle-group">
              <span className="order-config-card__toggle-label">Aceptar pedidos</span>
              <label className="order-config-switch">
                <input
                  type="checkbox"
                  checked={delivery}
                  onChange={(e) => setDelivery(e.target.checked)}
                />
                <span className="order-config-switch-slider"></span>
              </label>
            </div>
          </div>

          <div className="order-config-card__delivery-info">
            <p className="order-config-card__description" style={{ marginBottom: 0 }}>
              Configurar precios y cobertura de envío
            </p>
            <div className="order-config-card__delivery-actions">
              <button
                type="button"
                className="order-config-pill"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowZonesModal(true);
                }}
                style={{ cursor: 'pointer' }}
              >
                <span className="order-config-pill-icon">🗺️</span>
                Áreas personalizadas
                {deliveryZones.length > 0 && (
                  <span className="order-config-zones-count">{deliveryZones.length}</span>
                )}
              </button>
              <button
                type="button"
                className="order-config-edit-link"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowZonesModal(true);
                }}
              >
                <Edit2 size={14} /> Editar configuración de entrega
              </button>
            </div>
          </div>
          {/* Mostrar resumen de zonas si existen */}
          {deliveryZones.length > 0 && (
            <div className="order-config-zones-summary">
              <div className="order-config-zones-summary-title">
                <MapPin size={14} /> Zonas configuradas:
              </div>
              <div className="order-config-zones-list">
                {deliveryZones.map((zone, idx) => (
                  <span key={idx} className="order-config-zone-tag">
                    {zone.properties.nombre} - ${zone.properties.precio_envio}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CARD 4: AutoPrinter */}
        <div className="order-config-card">
          <div className="order-config-card__header">
            <div className="order-config-card__title-group">
              <Download className="order-config-card__icon" size={20} />
              <h2 className="order-config-card__title">Impresión automática (Windows)</h2>
            </div>
          </div>
          <p className="order-config-card__description">
            Descarga nuestro programa de escritorio para que los tickets se impriman automáticamente sin ventanas emergentes. Ideal para Windows.
          </p>
          <div className="order-config-card__body">
            <a 
              href="/Market-Tec-AutoPrinter.exe" 
              download
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                background: '#3b82f6',
                color: 'white',
                padding: '12px 20px',
                borderRadius: '8px',
                textDecoration: 'none',
                fontWeight: '600',
                transition: 'background 0.2s',
                width: 'fit-content'
              }}
            >
              <Download size={18} />
              Descargar Market-Tec AutoPrinter
            </a>
          </div>
        </div>

      </div>

      {/* Modal de zonas de envío */}
      <DeliveryZonesModal
        isOpen={showZonesModal}
        onClose={() => setShowZonesModal(false)}
        onSave={handleSaveZones}
        initialZones={deliveryZones}
      />
    </div>
  );
}
