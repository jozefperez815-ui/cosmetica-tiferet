import { useState, useEffect } from 'react';
import { X, Settings } from 'lucide-react';
import './OrderSettingsModal.css';

export default function OrderSettingsModal({ order, onClose, onSave }) {
  const [type, setType] = useState(order?.type || 'mostrador');
  const [scheduledAt, setScheduledAt] = useState('');
  const [deliveryPerson, setDeliveryPerson] = useState(order?.delivery_person || '');
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    // Format existing scheduled_at to local datetime-local string if it exists
    if (order?.scheduled_at) {
      try {
        const d = new Date(order.scheduled_at);
        // adjust to local timezone format for datetime-local: YYYY-MM-DDTHH:mm
        const tzoffset = d.getTimezoneOffset() * 60000; //offset in milliseconds
        const localISOTime = (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16);
        setScheduledAt(localISOTime);
      } catch (e) {
        console.error(e);
      }
    }
    
    // Fetch users (delivery persons)
    const fetchUsers = async () => {
      setLoadingUsers(true);
      try {
        const res = await fetch('/api/users');
        if (res.ok) {
          const data = await res.json();
          // Solo mostrar usuarios activos (puedes filtrar por roles si es necesario)
          setUsers(data);
        }
      } catch (e) {
        console.error('Error fetching users:', e);
      } finally {
        setLoadingUsers(false);
      }
    };
    fetchUsers();
  }, [order]);

  const handleSave = () => {
    // Convert local datetime back to ISO for backend
    let parsedDate = null;
    if (scheduledAt) {
      parsedDate = new Date(scheduledAt).toISOString();
    }

    onSave({
      type,
      scheduled_at: parsedDate,
      delivery_person: deliveryPerson || null,
    });
  };

  return (
    <div className="settings-modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={e => e.stopPropagation()}>
        <div className="settings-modal__header">
          <h2 className="settings-modal__title">
            <Settings size={20} />
            Ajustes del Pedido
          </h2>
          <button className="settings-modal__close" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="settings-modal__body">
          <div className="settings-modal__group">
            <label className="settings-modal__label">Tipo de servicio</label>
            <select 
              className="settings-modal__select" 
              value={type} 
              onChange={e => setType(e.target.value)}
            >
              <option value="mostrador">Mostrador (Para llevar / Local)</option>
              <option value="domicilio">A domicilio</option>
              <option value="mesas">Mesa</option>
            </select>
          </div>

          <div className="settings-modal__group">
            <label className="settings-modal__label">Fecha/Hora de entrega esperada</label>
            <input 
              type="datetime-local" 
              className="settings-modal__input" 
              value={scheduledAt} 
              onChange={e => setScheduledAt(e.target.value)}
            />
          </div>

          {type === 'domicilio' && (
            <div className="settings-modal__group">
              <label className="settings-modal__label">Asignar Repartidor</label>
              <select 
                className="settings-modal__select" 
                value={deliveryPerson} 
                onChange={e => setDeliveryPerson(e.target.value)}
                disabled={loadingUsers}
              >
                <option value="">Sin asignar</option>
                {users.map(u => (
                  <option key={u.id} value={u.name || u.email}>
                    {u.name || u.email}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="settings-modal__footer">
          <button className="settings-modal__save-btn" onClick={handleSave}>
            Guardar Ajustes
          </button>
        </div>
      </div>
    </div>
  );
}
