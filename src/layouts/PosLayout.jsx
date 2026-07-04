/**
 * ========================================================
 * PosLayout - Layout compartido del POS (área privada)
 * ========================================================
 * 
 * Contiene la estructura fija: Header + Sidebar + BottomNav.
 * Las páginas internas se renderizan vía <Outlet />.
 * ========================================================
 */

import { useState, useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import AppHeader from '../components/AppHeader/AppHeader';
import Sidebar from '../components/Sidebar/Sidebar';
import BottomNav from '../components/BottomNav/BottomNav';
import db from '../services/database';

export default function PosLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  
  const lastSeenTimestamp = useRef(null);
  const isInitialLoad = useRef(true);

  // Global polling for new orders
  useEffect(() => {
    const checkNewOrders = async () => {
      try {
        const data = await db.orders.getAll();
        
        if (data && data.length > 0) {
          // Usar created_at como referencia (resiliente al reinicio diario de numeración)
          const latestTimestamp = data.reduce((max, o) => {
            const ts = o.created_at || '';
            return ts > max ? ts : max;
          }, '');

          if (isInitialLoad.current) {
            lastSeenTimestamp.current = latestTimestamp;
            isInitialLoad.current = false;
            return;
          }

          if (latestTimestamp > lastSeenTimestamp.current) {
            // Filtrar pedidos nuevos que NO vengan del PDV local
            const newExternalOrders = data.filter(o => 
              (o.created_at || '') > lastSeenTimestamp.current && 
              o.source !== 'pdv'
            );
            
            if (newExternalOrders.length > 0) {
              const latestOrder = newExternalOrders[0];
              const newOrdersCount = newExternalOrders.length;

              // Reproducir sonido
              try {
                const audio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
                audio.play().catch(e => console.log("Audio play prevented:", e));
              } catch(e) {}

              // Mostrar UI alert
              setNewOrderAlert({
                title: newOrdersCount > 1 ? `¡${newOrdersCount} Nuevos Pedidos!` : '¡Nuevo Pedido!',
                message: `Pedido #${latestOrder.order_number || ''} acaba de llegar.`
              });
              
              // Ocultar la alerta después de 6 segundos
              setTimeout(() => setNewOrderAlert(null), 6000);
            }
            
            // SIEMPRE actualizar el timestamp para no reprocesar
            lastSeenTimestamp.current = latestTimestamp;
          }
        }
      } catch (err) {
        console.error("Error global polling orders:", err);
      }
    };

    const interval = setInterval(checkNewOrders, 8000); // Revisar cada 8 segundos
    checkNewOrders(); 
    
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="app">
      {/* Alerta flotante global */}
      {newOrderAlert && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          backgroundColor: '#4ade80',
          color: '#064e3b',
          padding: '16px 24px',
          borderRadius: '8px',
          boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          animation: 'slideIn 0.3s ease-out',
          border: '1px solid #22c55e',
          cursor: 'pointer'
        }} onClick={() => setNewOrderAlert(null)}>
          <strong style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{newOrderAlert.title}</strong>
          <span style={{ fontSize: '1rem' }}>{newOrderAlert.message}</span>
        </div>
      )}

      <AppHeader onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <BottomNav />

      <main className="app__main">
        <Outlet />
      </main>
    </div>
  );
}
