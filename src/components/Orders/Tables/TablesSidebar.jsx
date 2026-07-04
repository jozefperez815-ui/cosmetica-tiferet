import React, { useState } from 'react';
import { X, ChevronDown, ChevronUp, GripVertical, Trash2, Plus, AppWindow, MoreVertical } from 'lucide-react';
import './Tables.css';

export default function TablesSidebar({
  rooms,
  onClose,
  onAddRoom,
  onUpdateRoom,
  onDeleteRoom,
  onAddTable,
  onUpdateTable,
  onDeleteTable
}) {
  const [openRooms, setOpenRooms] = useState(
    rooms.length > 0 ? [rooms[0].id] : []
  );
  const [activeRoomMenu, setActiveRoomMenu] = useState(null);

  const toggleRoom = (id) => {
    setOpenRooms(prev =>
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  return (
    <div className="tables-sidebar">
      <div className="tables-sidebar__header">
        <button className="tables-sidebar__close" onClick={onClose}>
          <X size={24} />
        </button>
        <h2 className="tables-sidebar__title">Preparar salas y mesas</h2>
      </div>

      <div className="tables-sidebar__content">
        {rooms.map((room) => {
          const isOpen = openRooms.includes(room.id);
          const tables = room.tables || [];

          return (
            <div key={room.id} className="tables-sidebar__room-acc">
              <div className="tables-sidebar__room-acc-header">
                <div onClick={() => toggleRoom(room.id)} className="tables-sidebar__chevron">
                  {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </div>
                
                <div className="tables-sidebar__input-wrap">
                  <input
                    type="text"
                    className="tables-sidebar__input"
                    value={room.name}
                    onChange={(e) => onUpdateRoom(room.id, e.target.value)}
                    maxLength={16}
                  />
                  <span className="tables-sidebar__input-count">
                    {room.name.length}/16
                  </span>
                </div>

                <div className="tables-sidebar__room-stats">
                  <span>{tables.length}</span>
                  <AppWindow size={16} />
                  <div style={{ position: 'relative' }}>
                    <button 
                      className="tables-sidebar__icon-btn tables-sidebar__icon-btn--more" 
                      title="Opciones de sala"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveRoomMenu(activeRoomMenu === room.id ? null : room.id);
                      }}
                    >
                      <MoreVertical size={16} />
                    </button>
                    {activeRoomMenu === room.id && (
                      <div 
                        style={{
                          position: 'absolute',
                          top: '100%',
                          right: 0,
                          backgroundColor: 'white',
                          boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                          border: '1px solid #eee',
                          borderRadius: '8px',
                          padding: '4px',
                          zIndex: 100,
                          minWidth: '120px'
                        }}
                      >
                        <button
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px',
                            background: 'transparent',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            borderRadius: '4px',
                            fontSize: '14px',
                            textAlign: 'left'
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('¿Deseas continuar con esta operación y eliminar la sala?')) {
                              onDeleteRoom(room.id);
                            }
                            setActiveRoomMenu(null);
                          }}
                        >
                          <Trash2 size={14} /> Eliminar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {isOpen && (
                <div className="tables-sidebar__room-acc-body">
                  {tables.map((table) => (
                    <div key={table.id} className="tables-sidebar__table-item">
                      <GripVertical size={16} className="tables-sidebar__table-drag" />
                      <div className="tables-sidebar__input-wrap">
                        <input
                          type="text"
                          className="tables-sidebar__input"
                          value={table.name}
                          onChange={(e) => onUpdateTable(table.id, room.id, { name: e.target.value })}
                          maxLength={14}
                        />
                        <span className="tables-sidebar__input-count">
                          {table.name.length}/14
                        </span>
                      </div>
                      <button 
                        className="tables-sidebar__icon-btn"
                        onClick={() => onDeleteTable(table.id, room.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}

                  <button 
                    className="tables-sidebar__add-table-btn"
                    onClick={() => onAddTable(room.id)}
                  >
                    <Plus size={14} />
                    <span>Nueva mesa</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="tables-sidebar__footer">
        <button className="tables-sidebar__add-room-btn" onClick={() => onAddRoom()}>
          <Plus size={20} />
          <span>Sala</span>
        </button>
      </div>
    </div>
  );
}
