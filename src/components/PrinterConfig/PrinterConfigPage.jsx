import React, { useState, useEffect } from 'react';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase } from '../../services/supabaseClient';
import { Printer, Cloud, RefreshCw, Save, CheckCircle } from 'lucide-react';
import TicketSimulator from './TicketSimulator';
import './PrinterConfigPage.css';

export default function PrinterConfigPage() {
  const { settings, updateSettings } = useSettings();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [onlinePrinters, setOnlinePrinters] = useState([]);
  const [scanning, setScanning] = useState(false);

  // Form state
  const [config, setConfig] = useState({
    autoprint_kitchen_enabled: false,
    autoprint_kitchen_printer: '',
    autoprint_customer_enabled: false,
    autoprint_customer_printer: '',
    autoprint_web_mode: 'manual', // 'manual' | 'immediate'
    kitchen_ticket_font_size: '1',
    kitchen_ticket_line_spacing: '30',
    customer_ticket_font_size: '1',
    customer_ticket_line_spacing: '30',
  });

  useEffect(() => {
    if (settings) {
      setConfig({
        autoprint_kitchen_enabled: settings.autoprint_kitchen_enabled === 'true',
        autoprint_kitchen_printer: settings.autoprint_kitchen_printer || '',
        autoprint_customer_enabled: settings.autoprint_customer_enabled === 'true',
        autoprint_customer_printer: settings.autoprint_customer_printer || '',
        autoprint_web_mode: settings.autoprint_web_mode || 'manual',
        kitchen_ticket_font_size: settings.kitchen_ticket_font_size || settings.ticket_font_size || '1',
        kitchen_ticket_line_spacing: settings.kitchen_ticket_line_spacing || settings.ticket_line_spacing || '30',
        customer_ticket_font_size: settings.customer_ticket_font_size || settings.ticket_font_size || '1',
        customer_ticket_line_spacing: settings.customer_ticket_line_spacing || settings.ticket_line_spacing || '30',
      });
    }
    scanPrinters();
  }, [settings]);

  const scanPrinters = async () => {
    setScanning(true);
    try {
      const sessionStr = localStorage.getItem('pos_session');
      const storeId = sessionStr ? JSON.parse(sessionStr).id : null;
      if (!storeId) {
        setOnlinePrinters([]);
        setScanning(false);
        return;
      }

      // Leer las impresoras registradas por el AutoPrinter desde la tabla settings
      const { data: settingsData } = await supabase
        .from('settings')
        .select('key, value')
        .eq('store_id', storeId)
        .in('key', ['autoprinter_device', 'autoprinter_printers', 'autoprinter_name', 'autoprinter_config']);

      if (!settingsData || settingsData.length === 0) {
        setOnlinePrinters([]);
        setScanning(false);
        return;
      }

      const settingsMap = {};
      settingsData.forEach(s => { settingsMap[s.key] = s.value; });

      const deviceName = settingsMap['autoprinter_device'] || 'Desconocido';
      const defaultPrinter = settingsMap['autoprinter_name'] || '';
      let selectedPrinters = [];
      try {
        const configObj = JSON.parse(settingsMap['autoprinter_config'] || '{}');
        Object.entries(configObj).forEach(([name, props]) => {
          if (props && props.enabled) {
            selectedPrinters.push(name);
          }
        });
      } catch(e) {}

      // Si por alguna razón configObj estaba vacío pero existe un defaultPrinter guardado a la antigua, lo incluimos
      if (selectedPrinters.length === 0 && defaultPrinter) {
        selectedPrinters.push(defaultPrinter);
      }

      // Asumimos en línea si existe el registro. El Presence check causa desconexiones en el POS.
      const isOnline = true;

      if (selectedPrinters.length > 0) {
        // Mostrar solo las impresoras seleccionadas en el equipo remoto
        const printers = selectedPrinters.map(name => ({
          printer: name,
          device: deviceName,
          online: isOnline,
          isDefault: name === defaultPrinter
        }));
        setOnlinePrinters(printers);
      } else {
        setOnlinePrinters([]);
      }
    } catch (err) {
      console.error(err);
      setOnlinePrinters([]);
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await updateSettings({
        autoprint_kitchen_enabled: config.autoprint_kitchen_enabled ? 'true' : 'false',
        autoprint_kitchen_printer: config.autoprint_kitchen_printer,
        autoprint_customer_enabled: config.autoprint_customer_enabled ? 'true' : 'false',
        autoprint_customer_printer: config.autoprint_customer_printer,
        autoprint_web_mode: config.autoprint_web_mode,
        kitchen_ticket_font_size: config.kitchen_ticket_font_size || '1',
        kitchen_ticket_line_spacing: config.kitchen_ticket_line_spacing || '30',
        customer_ticket_font_size: config.customer_ticket_font_size || '1',
        customer_ticket_line_spacing: config.customer_ticket_line_spacing || '30',
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Error saving settings', err);
      alert('Error al guardar configuraciones');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="printer-config-page oe-page">
      <div className="oe-page__header">
        <h1 className="oe-page__title">
          <Printer className="oe-page__title-icon" />
          Impresoras y Tickets
        </h1>
        <button 
          className="oe-btn oe-btn--primary" 
          onClick={handleSave} 
          disabled={saving}
        >
          {saving ? <RefreshCw className="spinner" size={18} /> : saveSuccess ? <CheckCircle size={18} /> : <Save size={18} />}
          {saving ? 'Guardando...' : saveSuccess ? 'Guardado' : 'Guardar Cambios'}
        </button>
      </div>

      <div className="printer-config-content">
        <div className="config-card">
          <h2 className="config-card__title">Escáner de Impresoras</h2>
          <p className="config-card__desc">
            Equipos AutoPrinter actualmente encendidos y conectados.
          </p>
          <div className="printer-list">
            {scanning ? (
              <div className="scanning-msg"><RefreshCw className="spinner" size={16}/> Buscando impresoras...</div>
            ) : onlinePrinters.length > 0 ? (
              onlinePrinters.map((p, idx) => (
                <div key={idx} className="printer-item">
                  <Cloud size={18} color={p.online ? "#3b82f6" : "#9ca3af"} />
                  <div className="printer-info">
                    <strong>{p.printer} {p.isDefault ? <span style={{fontSize:'11px', background:'#dbeafe', color:'#1e40af', padding:'2px 6px', borderRadius:'4px', marginLeft:'6px'}}>Principal</span> : ''}</strong>
                    <span>Equipo: {p.device} — <span style={{color: p.online ? '#16a34a' : '#dc2626', fontWeight: 600}}>{p.online ? '🟢 En línea' : '🔴 Desconectado'}</span></span>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-printers">No se encontraron equipos registrados. Asegúrate de que el AutoPrinter haya iniciado sesión al menos una vez.</div>
            )}
            <button className="oe-btn oe-btn--outline btn-rescan" onClick={scanPrinters} disabled={scanning}>
              Volver a escanear
            </button>
          </div>
        </div>

        <div className="config-card">
          <h2 className="config-card__title">Cocina</h2>
          <div className="config-row">
            <label className="toggle-label">
              <input 
                type="checkbox" 
                checked={config.autoprint_kitchen_enabled}
                onChange={(e) => setConfig({ ...config, autoprint_kitchen_enabled: e.target.checked })}
              />
              <span className="toggle-text">Auto-Imprimir Ticket de Cocina</span>
            </label>
          </div>
          <div className="config-row">
            <label>Impresora Destino (Usada para impresión automática y manual):</label>
            <select 
              className="oe-input"
              value={config.autoprint_kitchen_printer}
              onChange={(e) => setConfig({ ...config, autoprint_kitchen_printer: e.target.value })}
            >
              <option value="">Seleccione una impresora...</option>
              {onlinePrinters.map((p, i) => (
                <option key={i} value={p.printer}>{p.printer} ({p.device})</option>
              ))}
            </select>
            <small style={{display:'block', marginTop:'4px', color:'#64748b'}}>O escribir nombre exacto si no aparece arriba:</small>
            <input 
              type="text" 
              className="oe-input" 
              value={config.autoprint_kitchen_printer}
              onChange={(e) => setConfig({ ...config, autoprint_kitchen_printer: e.target.value })}
              placeholder="Ej. EPSON TM-T20"
              style={{marginTop: '4px'}}
            />
          </div>
          
          {/* Apariencia Cocina */}
          <div className="config-row" style={{ display: 'flex', gap: '32px', flexWrap: 'wrap', marginTop: '16px' }}>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <label>Tamaño de Fuente:</label>
              <select 
                className="oe-input"
                value={config.kitchen_ticket_font_size}
                onChange={(e) => setConfig({ ...config, kitchen_ticket_font_size: e.target.value })}
                style={{ marginBottom: '16px' }}
              >
                <option value="1">Normal (x1)</option>
                <option value="2">Grande (x2) - Recomendado para 80mm</option>
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <label>Espaciado entre líneas:</label>
              <select 
                className="oe-input"
                value={config.kitchen_ticket_line_spacing}
                onChange={(e) => setConfig({ ...config, kitchen_ticket_line_spacing: e.target.value })}
                style={{ marginBottom: '16px' }}
              >
                <option value="16">Muy Compacto (16 pts)</option>
                <option value="20">Súper Compacto (20 pts)</option>
                <option value="24">Compacto (24 pts)</option>
                <option value="30">Normal (30 pts) - Recomendado</option>
                <option value="40">Amplio (40 pts)</option>
                <option value="0">Automático de impresora</option>
              </select>
              <p style={{ fontSize: '11px', color: '#64748b' }}>Ajusta qué tan juntas se imprimen las líneas en cocina.</p>
            </div>
          </div>
          
          <div style={{ flex: 1, minWidth: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#f8f9fa', padding: '16px', borderRadius: '8px', marginTop: '16px' }}>
            <h3 style={{ fontSize: '14px', marginBottom: '16px', color: '#64748b' }}>Vista Previa Cocina</h3>
            <TicketSimulator fontSize={config.kitchen_ticket_font_size} lineSpacing={config.kitchen_ticket_line_spacing} />
          </div>

          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
            <button className="oe-btn oe-btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar Configuración de Cocina'}
            </button>
          </div>
        </div>

        <div className="config-card">
          <h2 className="config-card__title">Caja / Cliente</h2>
          <div className="config-row">
            <label className="toggle-label">
              <input 
                type="checkbox" 
                checked={config.autoprint_customer_enabled}
                onChange={(e) => setConfig({ ...config, autoprint_customer_enabled: e.target.checked })}
              />
              <span className="toggle-text">Auto-Imprimir Ticket de Cliente</span>
            </label>
          </div>
          <div className="config-row">
            <label>Impresora Destino (Usada para impresión automática y manual):</label>
            <select 
              className="oe-input"
              value={config.autoprint_customer_printer}
              onChange={(e) => setConfig({ ...config, autoprint_customer_printer: e.target.value })}
            >
              <option value="">Seleccione una impresora...</option>
              {onlinePrinters.map((p, i) => (
                <option key={i} value={p.printer}>{p.printer} ({p.device})</option>
              ))}
            </select>
            <small style={{display:'block', marginTop:'4px', color:'#64748b'}}>O escribir nombre exacto:</small>
            <input 
              type="text" 
              className="oe-input" 
              value={config.autoprint_customer_printer}
              onChange={(e) => setConfig({ ...config, autoprint_customer_printer: e.target.value })}
              placeholder="Ej. EPSON TM-T20"
              style={{marginTop: '4px'}}
            />
          </div>
          
          {/* Apariencia Caja / Cliente */}
          <div className="config-row" style={{ display: 'flex', gap: '32px', flexWrap: 'wrap', marginTop: '16px' }}>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <label>Tamaño de Fuente:</label>
              <select 
                className="oe-input"
                value={config.customer_ticket_font_size}
                onChange={(e) => setConfig({ ...config, customer_ticket_font_size: e.target.value })}
                style={{ marginBottom: '16px' }}
              >
                <option value="1">Normal (x1)</option>
                <option value="2">Grande (x2) - Recomendado para 80mm</option>
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <label>Espaciado entre líneas:</label>
              <select 
                className="oe-input"
                value={config.customer_ticket_line_spacing}
                onChange={(e) => setConfig({ ...config, customer_ticket_line_spacing: e.target.value })}
                style={{ marginBottom: '16px' }}
              >
                <option value="16">Muy Compacto (16 pts)</option>
                <option value="20">Súper Compacto (20 pts)</option>
                <option value="24">Compacto (24 pts)</option>
                <option value="30">Normal (30 pts) - Recomendado</option>
                <option value="40">Amplio (40 pts)</option>
                <option value="0">Automático de impresora</option>
              </select>
              <p style={{ fontSize: '11px', color: '#64748b' }}>Ajusta qué tan juntas se imprimen las líneas para el cliente.</p>
            </div>
          </div>
          
          <div style={{ flex: 1, minWidth: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: '#f8f9fa', padding: '16px', borderRadius: '8px', marginTop: '16px' }}>
            <h3 style={{ fontSize: '14px', marginBottom: '16px', color: '#64748b' }}>Vista Previa Caja / Cliente</h3>
            <TicketSimulator fontSize={config.customer_ticket_font_size} lineSpacing={config.customer_ticket_line_spacing} />
          </div>

          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
            <button className="oe-btn oe-btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar Configuración de Caja'}
            </button>
          </div>
        </div>

        <div className="config-card">
          <h2 className="config-card__title">Menú Público (Pedidos Web)</h2>
          <p className="config-card__desc">
            Comportamiento cuando un cliente manda su pedido desde la página web.
          </p>
          <div className="config-row">
            <label>Momento de impresión automática (Cocina y Cliente):</label>
            <select 
              className="oe-input"
              value={config.autoprint_web_mode}
              onChange={(e) => setConfig({ ...config, autoprint_web_mode: e.target.value })}
            >
              <option value="manual">Cuando yo acepte/guarde el pedido en el POS (Recomendado)</option>
              <option value="immediate">Inmediato en cuanto el cliente hace el pedido en la web</option>
            </select>
            {config.autoprint_web_mode === 'immediate' && (
              <div className="alert-warning" style={{marginTop: '8px', padding: '8px', backgroundColor: '#fef3c7', color: '#b45309', borderRadius: '4px', fontSize: '13px'}}>
                ⚠️ Atención: Los clientes podrían mandar a imprimir tickets a cocina aunque no hayan pagado todavía.
              </div>
            )}
          </div>
          <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
            <button className="oe-btn oe-btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar Comportamiento Web'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
