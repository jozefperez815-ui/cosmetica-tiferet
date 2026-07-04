import React, { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient';
import { X, Trash2, Printer } from 'lucide-react';
import './PrintQueueModal.css';

export default function PrintQueueModal({ isOpen, onClose }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      fetchJobs();
    }
  }, [isOpen]);

  const fetchJobs = async () => {
    setLoading(true);
    const sessionStr = localStorage.getItem('pos_session');
    const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';

    const { data, error } = await supabase
      .from('print_jobs')
      .select('id, order_number, printer_name, created_at')
      .eq('store_id', storeId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (!error && data) {
      setJobs(data);
    }
    setLoading(false);
  };

  const handleDelete = async (id) => {
    const { error } = await supabase
      .from('print_jobs')
      .delete()
      .eq('id', id);
    if (!error) {
      setJobs(jobs.filter(j => j.id !== id));
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm("¿Seguro que deseas eliminar TODOS los tickets en cola?")) return;
    const sessionStr = localStorage.getItem('pos_session');
    const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';

    const { error } = await supabase
      .from('print_jobs')
      .delete()
      .eq('store_id', storeId)
      .eq('status', 'pending');
    
    if (!error) {
      setJobs([]);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="print-queue-overlay" onClick={onClose}>
      <div className="print-queue-modal" onClick={e => e.stopPropagation()}>
        <div className="print-queue-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Printer size={20} />
            <h2>Tickets en Cola ({jobs.length})</h2>
          </div>
          <button className="print-queue-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="print-queue-content">
          {loading ? (
            <p className="print-queue-empty">Cargando...</p>
          ) : jobs.length === 0 ? (
            <p className="print-queue-empty">No hay tickets en cola.</p>
          ) : (
            <div className="print-queue-list">
              {jobs.map(job => (
                <div key={job.id} className="print-queue-item">
                  <div className="print-queue-info">
                    <strong>Pedido #{job.order_number || 'S/N'}</strong>
                    <span className="print-queue-date">
                      {new Date(job.created_at).toLocaleString()}
                    </span>
                    <span className="print-queue-printer">
                      Destino: {job.printer_name}
                    </span>
                  </div>
                  <button 
                    className="print-queue-delete-btn"
                    onClick={() => handleDelete(job.id)}
                    title="Eliminar este ticket"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {jobs.length > 0 && (
          <div className="print-queue-footer">
            <button className="oe-btn oe-btn--danger" onClick={handleDeleteAll} style={{ width: '100%' }}>
              Eliminar Todos los Pendientes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
