import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, ArrowUpDown } from 'lucide-react';
import './FinancialRecordsPage.css';
import db from '../../services/database';

export default function FinancialRecordsPage() {
  const [records, setRecords] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ type: 'income', concept: '', amount: '', category: '', notes: '' });
  const [loading, setLoading] = useState(true);

  const fetchRecords = useCallback(async () => {
    try {
      const data = await db.financialRecords.getAll(activeTab);
      setRecords(data || []);
    } catch (err) {
      console.error(err);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleCreate = async () => {
    if (!form.concept || !form.amount) return;
    try {
      await db.financialRecords.create({ ...form, amount: parseFloat(form.amount) });
      setModalOpen(false);
      setForm({ type: 'income', concept: '', amount: '', category: '', notes: '' });
      fetchRecords();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await db.financialRecords.delete(id);
      fetchRecords();
    } catch (err) {
      console.error(err);
    }
  };

  const totalIncome = records.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const totalExpense = records.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  const balance = totalIncome - totalExpense;

  const formatDate = (d) => {
    if (!d) return '';
    const dt = new Date(d);
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="financial-page">
      <div className="financial-page__header">
        <h1 className="financial-page__title">Registros financieros</h1>
        <div className="financial-page__actions">
          <button className="financial-btn financial-btn--primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Nuevo registro
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="financial-summary">
        <div className="financial-summary__card">
          <div className="financial-summary__label">Ingresos</div>
          <div className="financial-summary__value financial-summary__value--income">
            + MXN {totalIncome.toFixed(2)}
          </div>
        </div>
        <div className="financial-summary__card">
          <div className="financial-summary__label">Egresos</div>
          <div className="financial-summary__value financial-summary__value--expense">
            - MXN {totalExpense.toFixed(2)}
          </div>
        </div>
        <div className="financial-summary__card">
          <div className="financial-summary__label">Balance</div>
          <div className="financial-summary__value financial-summary__value--balance">
            MXN {balance.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="financial-tabs">
        <button className={`financial-tab ${activeTab === 'all' ? 'financial-tab--active' : ''}`} onClick={() => setActiveTab('all')}>
          Todos
        </button>
        <button className={`financial-tab ${activeTab === 'income' ? 'financial-tab--active' : ''}`} onClick={() => setActiveTab('income')}>
          Ingresos
        </button>
        <button className={`financial-tab ${activeTab === 'expense' ? 'financial-tab--active' : ''}`} onClick={() => setActiveTab('expense')}>
          Egresos
        </button>
      </div>

      {/* Table */}
      <div className="financial-content">
        <table className="financial-table">
          <thead>
            <tr>
              <th>TIPO</th>
              <th>CONCEPTO</th>
              <th>CATEGORÍA</th>
              <th>FECHA</th>
              <th style={{ textAlign: 'right' }}>MONTO</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="financial-empty">Cargando...</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan="6" className="financial-empty">No hay registros financieros</td></tr>
            ) : (
              records.map(r => (
                <tr key={r.id}>
                  <td>
                    <span className={`financial-type-badge financial-type-badge--${r.type === 'income' ? 'income' : 'expense'}`}>
                      {r.type === 'income' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {r.type === 'income' ? 'Ingreso' : 'Egreso'}
                    </span>
                  </td>
                  <td>{r.concept}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{r.category || '—'}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDate(r.created_at)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <span className={`financial-amount financial-amount--${r.type === 'income' ? 'income' : 'expense'}`}>
                      {r.type === 'income' ? '+' : '-'} ${r.amount.toFixed(2)}
                    </span>
                  </td>
                  <td>
                    <button className="financial-delete-btn" onClick={() => handleDelete(r.id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="financial-modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="financial-modal" onClick={e => e.stopPropagation()}>
            <h2 className="financial-modal__title">Nuevo registro financiero</h2>

            <div className="financial-modal__group">
              <label className="financial-modal__label">Tipo</label>
              <div className="financial-modal__type-toggle">
                <button
                  className={`financial-modal__type-btn ${form.type === 'income' ? 'financial-modal__type-btn--active-income' : ''}`}
                  onClick={() => setForm({ ...form, type: 'income' })}
                >
                  <TrendingUp size={14} style={{ marginRight: 4 }} /> Ingreso
                </button>
                <button
                  className={`financial-modal__type-btn ${form.type === 'expense' ? 'financial-modal__type-btn--active-expense' : ''}`}
                  onClick={() => setForm({ ...form, type: 'expense' })}
                >
                  <TrendingDown size={14} style={{ marginRight: 4 }} /> Egreso
                </button>
              </div>
            </div>

            <div className="financial-modal__group">
              <label className="financial-modal__label">Concepto</label>
              <input
                className="financial-modal__input"
                placeholder="Ej: Pago de renta, Venta extra..."
                value={form.concept}
                onChange={e => setForm({ ...form, concept: e.target.value })}
              />
            </div>

            <div className="financial-modal__group">
              <label className="financial-modal__label">Monto (MXN)</label>
              <input
                className="financial-modal__input"
                type="number"
                placeholder="0.00"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })}
              />
            </div>

            <div className="financial-modal__group">
              <label className="financial-modal__label">Categoría</label>
              <select
                className="financial-modal__select"
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
              >
                <option value="">Sin categoría</option>
                <option value="Alimentos">Alimentos</option>
                <option value="Servicios">Servicios</option>
                <option value="Nómina">Nómina</option>
                <option value="Renta">Renta</option>
                <option value="Insumos">Insumos</option>
                <option value="Otro">Otro</option>
              </select>
            </div>

            <div className="financial-modal__group">
              <label className="financial-modal__label">Notas</label>
              <textarea
                className="financial-modal__textarea"
                placeholder="Notas adicionales..."
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="financial-modal__actions">
              <button className="financial-btn financial-btn--outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </button>
              <button className="financial-btn financial-btn--primary" onClick={handleCreate}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
