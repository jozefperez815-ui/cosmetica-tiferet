import React, { useState, useEffect } from 'react';
import { Printer, PowerOff, AlertCircle, Cloud, CheckCircle, Server, Usb, Monitor, Wifi, List } from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import PrintQueueModal from './PrintQueueModal';

// Mapa de iconos y etiquetas según tipo de conexión
const CONNECTION_INFO = {
  serial: { icon: Monitor, label: 'Serial', color: '#10b981' },
  usb: { icon: Usb, label: 'USB', color: '#8b5cf6' },
  server: { icon: Cloud, label: 'Nube', color: '#3b82f6' },
};

export default function PrinterConnector({ printerState }) {
  const { isConnected, isConnecting, printerType, deviceName, error, connect, connectCloud, scanOnlinePrinters, disconnect, printTest } = printerState;
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  // Modal para seleccionar impresora en la nube
  const [showPrinterModal, setShowPrinterModal] = useState(false);
  const [onlinePrinters, setOnlinePrinters] = useState([]);
  const [scanningPrinters, setScanningPrinters] = useState(false);
  const [localError, setLocalError] = useState(null);

  // Consultar cantidad de pendientes de vez en cuando
  useEffect(() => {
    const fetchPendingCount = async () => {
      const sessionStr = localStorage.getItem('pos_session');
      const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';
      const { count } = await supabase
        .from('print_jobs')
        .select('*', { count: 'exact', head: true })
        .eq('store_id', storeId)
        .eq('status', 'pending');
      setPendingCount(count || 0);
    };

    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleTest = async () => {
    if (!printTest) return;
    setTesting(true);
    setTestSuccess(false);
    const ok = await printTest();
    setTesting(false);
    if (ok) {
      setTestSuccess(true);
      setTimeout(() => setTestSuccess(false), 3000);
    }
  };

  const connInfo = printerType ? CONNECTION_INFO[printerType] : null;
  const ConnIcon = connInfo?.icon || Printer;

  // Detectar si estamos en Linux para mostrar el botón local
  const isLinux = typeof navigator !== 'undefined' && /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
  const supportsLocal = isLinux && (navigator.serial || navigator.usb);

  return (
    <div className="printer-connector" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      {/* LED Indicator */}
      <div
        title={isConnected ? `Conectado via ${connInfo?.label || printerType}: ${deviceName || ''}` : 'Desconectado'}
        style={{
          width: '10px',
          height: '10px',
          borderRadius: '50%',
          backgroundColor: isConnected ? (connInfo?.color || '#10b981') : isConnecting ? '#f59e0b' : '#ef4444',
          boxShadow: `0 0 8px ${isConnected ? `${connInfo?.color || '#10b981'}99` : isConnecting ? 'rgba(245, 158, 11, 0.6)' : 'rgba(239, 68, 68, 0.6)'}`,
          flexShrink: 0
        }}
      />

      {isConnected ? (
        <>
          <button
            onClick={disconnect}
            className="oe-btn oe-btn--danger"
            style={{ padding: '6px 12px', fontSize: '13px', display: 'flex', gap: '6px', alignItems: 'center' }}
            title={`Desconectar impresora (${connInfo?.label || printerType})`}
          >
            <PowerOff size={14} />
            <ConnIcon size={12} />
            {deviceName ? `${deviceName.substring(0, 20)}${deviceName.length > 20 ? '...' : ''}` : 'Desconectar'}
          </button>

          {/* Test print button */}
          <button
            onClick={handleTest}
            disabled={testing}
            className="oe-btn"
            style={{
              padding: '6px 12px',
              fontSize: '13px',
              display: 'flex',
              gap: '6px',
              alignItems: 'center',
              backgroundColor: testSuccess ? '#10b981' : 'var(--bg-tertiary, #374151)',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: testing ? 'wait' : 'pointer',
              transition: 'background-color 0.3s'
            }}
            title="Imprimir ticket de prueba"
          >
            {testSuccess ? <CheckCircle size={14} /> : <Printer size={14} />}
            {testing ? 'Imprimiendo...' : testSuccess ? '¡OK!' : 'Prueba'}
          </button>
        </>
      ) : (
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {/* Botón de impresión local (solo Linux con navegadores compatibles) */}
          {supportsLocal && (
            <button
              onClick={connect}
              disabled={isConnecting}
              className="oe-btn"
              style={{
                padding: '6px 12px',
                fontSize: '13px',
                display: 'flex',
                gap: '6px',
                alignItems: 'center',
                backgroundColor: '#10b981',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                cursor: isConnecting ? 'wait' : 'pointer'
              }}
              title="Conectar impresora local via USB/Serial"
            >
              <Usb size={14} />
              {isConnecting ? 'Buscando...' : 'Local'}
            </button>
          )}

          {/* Botón de impresión en la nube (AutoPrinter) */}
          <button
            onClick={async () => {
              setLocalError(null);
              setScanningPrinters(true);
              try {
                const printers = await scanOnlinePrinters();
                setScanningPrinters(false);
                if (printers.length === 0) {
                  setLocalError('No hay equipos AutoPrinter conectados actualmente.');
                } else if (printers.length === 1) {
                  connectCloud(printers[0].printer, printers[0].device);
                } else {
                  setOnlinePrinters(printers);
                  setShowPrinterModal(true);
                }
              } catch (err) {
                setScanningPrinters(false);
                setLocalError('Error escaneando impresoras en red.');
              }
            }}
            disabled={isConnecting || scanningPrinters}
            className="oe-btn"
            style={{
              padding: '6px 12px',
              fontSize: '13px',
              display: 'flex',
              gap: '6px',
              alignItems: 'center',
              backgroundColor: '#3b82f6',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: isConnecting ? 'wait' : 'pointer'
            }}
            title="Conectar impresora via AutoPrinter (nube)"
          >
            <Cloud size={14} />
            {isConnecting || scanningPrinters ? 'Buscando...' : 'AutoPrinter'}
          </button>
        </div>
      )}

      {(error || localError) && (
        <div title={error || localError} style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', maxWidth: '280px' }}>
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{error || localError}</span>
        </div>
      )}

      {/* Botón de Tickets en Cola */}
      <button
        onClick={() => setQueueModalOpen(true)}
        className="oe-btn"
        style={{
          padding: '6px 12px',
          fontSize: '13px',
          display: 'flex',
          gap: '6px',
          alignItems: 'center',
          backgroundColor: pendingCount > 0 ? '#ef4444' : 'var(--bg-tertiary, #374151)',
          color: '#fff',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          position: 'relative',
          transition: 'background-color 0.3s'
        }}
        title="Ver tickets en cola"
      >
        <List size={14} />
        Cola
        {pendingCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '-5px',
            right: '-5px',
            backgroundColor: '#fff',
            color: '#ef4444',
            borderRadius: '10px',
            padding: '2px 6px',
            fontSize: '10px',
            fontWeight: 'bold',
            boxShadow: '0 0 4px rgba(0,0,0,0.2)'
          }}>
            {pendingCount}
          </span>
        )}
      </button>

      {/* Modal de Cola */}
      <PrintQueueModal 
        isOpen={queueModalOpen} 
        onClose={() => {
          setQueueModalOpen(false);
          // Actualizar contador al cerrar
          const sessionStr = localStorage.getItem('pos_session');
          const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';
          supabase.from('print_jobs').select('*', { count: 'exact', head: true })
            .eq('store_id', storeId).eq('status', 'pending')
            .then(({ count }) => setPendingCount(count || 0));
        }} 
      />
      {/* Modal de Selección de Impresoras (cuando hay varias) */}
      {showPrinterModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', justifyContent: 'center', alignItems: 'center'
        }}>
          <div style={{
            backgroundColor: '#fff', borderRadius: '12px', padding: '24px',
            width: '90%', maxWidth: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Cloud size={20} color="#3b82f6" />
              AutoPrinters Disponibles
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '14px', color: '#64748b' }}>
              Se detectaron múltiples equipos listos para imprimir. Selecciona uno:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
              {onlinePrinters.map((p, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setShowPrinterModal(false);
                    connectCloud(p.printer, p.device);
                  }}
                  className="oe-btn"
                  style={{
                    padding: '12px', textAlign: 'left', display: 'flex', flexDirection: 'column',
                    backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer'
                  }}
                >
                  <strong style={{ fontSize: '14px' }}>{p.printer}</strong>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>Equipo: {p.device}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowPrinterModal(false)}
              className="oe-btn oe-btn--danger"
              style={{ marginTop: '16px', width: '100%', padding: '10px', borderRadius: '8px' }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
