import React, { useState, useEffect } from 'react';
import { Settings2, RefreshCw, Eye, Plus, Square } from 'lucide-react';
import useRooms from '../../../hooks/useRooms';
import TablesSidebar from './TablesSidebar';
import './Tables.css';

export default function TablesView({ orders = [], onTableClick }) {
  const {
    rooms,
    loading,
    addRoom,
    updateRoom,
    deleteRoom,
    addTable,
    updateTable,
    deleteTable
  } = useRooms();

  const [activeRoomId, setActiveRoomId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // all, free, occupied, billed
  const [showSidebar, setShowSidebar] = useState(false);

  useEffect(() => {
    if (rooms.length > 0 && !activeRoomId) {
      setActiveRoomId(rooms[0].id);
    } else if (rooms.length === 0) {
      setActiveRoomId(null);
    }
  }, [rooms, activeRoomId]);

  const activeRoom = rooms.find(r => r.id === activeRoomId);
  const tables = activeRoom?.tables || [];

  return (
    <div className="tables-view">
      {/* Top Filters & Summary */}
      <div className="tables-view__top-row">
        <div className="tables-view__filters">
          <button 
            className={`tables-view__filter-btn ${activeFilter === 'all' || activeFilter === 'free' ? 'active' : ''}`}
            onClick={() => setActiveFilter('free')}
            title="Mesas libres"
          >
            <Square size={18} fill={activeFilter === 'free' ? '#e0f2fe' : 'transparent'} />
          </button>
          <button 
            className={`tables-view__filter-btn ${activeFilter === 'occupied' ? 'active' : ''}`}
            onClick={() => setActiveFilter('occupied')}
            title="Mesas ocupadas"
            style={activeFilter === 'occupied' ? { borderColor: '#fdba74', color: '#ea580c', backgroundColor: '#fff7ed' } : {}}
          >
            <Square size={18} fill={activeFilter === 'occupied' ? '#fed7aa' : 'transparent'} />
          </button>
          <button 
            className={`tables-view__filter-btn ${activeFilter === 'billed' ? 'active' : ''}`}
            onClick={() => setActiveFilter('billed')}
            title="Por cobrar"
            style={activeFilter === 'billed' ? { borderColor: '#52525B', color: '#18181B', backgroundColor: '#F4F4F5' } : {}}
          >
            <Square size={18} fill={activeFilter === 'billed' ? '#bfdbfe' : 'transparent'} />
          </button>
        </div>
        
        <div className="tables-view__summary">
          <span>Total: <strong>MXN 0.00</strong></span>
          <Eye size={18} className="tables-view__summary-icon" />
        </div>
      </div>

      {/* Rooms Tab Bar */}
      <div className="tables-view__rooms-bar">
        {rooms.map(room => (
          <button
            key={room.id}
            className={`tables-view__room-tab ${activeRoomId === room.id ? 'active' : ''}`}
            onClick={() => setActiveRoomId(room.id)}
          >
            <span>{room.name}</span>
            <div className="tables-view__room-tab-badge">0</div>
            <div className="tables-view__room-tab-badge">0</div>
          </button>
        ))}
        
        <button 
          className="tables-view__new-room-btn"
          onClick={() => setShowSidebar(true)}
        >
          <Plus size={16} />
          Nueva sala
        </button>
        
        <div style={{ flex: 1 }} />
        
        <button 
          className="tables-view__filter-btn"
          onClick={() => setShowSidebar(true)}
          title="Preparar salas y mesas"
        >
          <Settings2 size={18} />
        </button>
      </div>

      {/* Grid de Mesas */}
      <div className="tables-view__grid-container">
        {loading ? (
          <div style={{ color: '#64748b' }}>Cargando mesas...</div>
        ) : (
          <div className="tables-view__grid">
            {tables.map(table => {
              const tableOrders = orders.filter(o => o.table_id === table.id && o.status !== 'completed' && o.status !== 'cancelled');
              const activeOrder = tableOrders[0];
              const isOccupied = tableOrders.length > 0;
              
              let statusText = '';
              let statusClass = '';
              if (activeOrder) {
                switch(activeOrder.status) {
                  case 'pending': statusText = 'Pendiente'; statusClass = 'status-pending'; break;
                  case 'preparation': statusText = 'En preparación'; statusClass = 'status-prep'; break;
                  case 'ready': statusText = 'Listo'; statusClass = 'status-ready'; break;
                  case 'delivered': statusText = 'Servido'; statusClass = 'status-delivered'; break;
                  default: statusText = activeOrder.status; break;
                }
              }

              return (
                <div 
                  key={table.id} 
                  className={`tables-view__table-card ${isOccupied ? 'occupied' : ''} ${statusClass}`}
                  onClick={() => onTableClick && onTableClick(table)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                >
                  <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{table.name}</span>
                  {isOccupied && activeOrder && (
                    <span style={{ fontSize: '0.75rem', fontWeight: '500', opacity: 0.9, background: 'rgba(0,0,0,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                      {statusText}
                    </span>
                  )}
                </div>
              );
            })}
            
            {activeRoomId && (
              <div 
                className="tables-view__new-table-card"
                onClick={() => setShowSidebar(true)}
              >
                <Plus size={24} />
                <span>Nueva mesa</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sidebar de Configuración */}
      {showSidebar && (
        <TablesSidebar
          rooms={rooms}
          onClose={() => setShowSidebar(false)}
          onAddRoom={addRoom}
          onUpdateRoom={updateRoom}
          onDeleteRoom={deleteRoom}
          onAddTable={addTable}
          onUpdateTable={updateTable}
          onDeleteTable={deleteTable}
        />
      )}
    </div>
  );
}
