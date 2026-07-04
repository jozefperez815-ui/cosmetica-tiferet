import React, { useState, useEffect } from 'react';
import { Tag, Plus, Trash2, Copy, Check, Percent, DollarSign, RefreshCw } from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import './Marketing.css';

export default function DiscountCodesPage() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  
  const [fCode, setFCode] = useState('');
  const [fType, setFType] = useState('percent');
  const [fValue, setFValue] = useState('');
  const [fMin, setFMin] = useState('');
  const [fLimit, setFLimit] = useState('');
  const [fExpires, setFExpires] = useState('');

  const getStoreId = () => {
    try {
      const sessionStr = localStorage.getItem('pos_session');
      if (sessionStr) {
        return JSON.parse(sessionStr).id;
      }
    } catch (e) {}
    return 'default';
  };

  useEffect(() => {
    loadCodes();
  }, []);

  const loadCodes = async () => {
    setLoading(true);
    const storeId = getStoreId();
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    
    if (data && !error) {
      setCodes(data);
    }
    setLoading(false);
  };

  const handleCopy = (code, id) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreate = async () => {
    if (!fCode.trim() || !fValue) return;
    const storeId = getStoreId();
    
    const newCode = {
      store_id: storeId,
      code: fCode.toUpperCase(),
      type: fType,
      value: Number(fValue),
      min_order: Number(fMin) || 0,
      usage_limit: Number(fLimit) || 999,
      used_count: 0,
      expires_at: fExpires || null,
      active: true
    };

    const { data, error } = await supabase.from('discount_codes').insert(newCode).select().single();
    if (!error && data) {
      setCodes([data, ...codes]);
      setShowForm(false);
      setFCode(''); setFValue(''); setFMin(''); setFLimit(''); setFExpires('');
    } else {
      alert('Error al crear el código. Quizás ya exista uno igual.');
    }
  };

  const toggleActive = async (id, currentActive) => {
    const { error } = await supabase.from('discount_codes').update({ active: !currentActive }).eq('id', id);
    if (!error) {
      setCodes(codes.map(c => c.id === id ? { ...c, active: !currentActive } : c));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Seguro que quieres eliminar este código?")) return;
    const { error } = await supabase.from('discount_codes').delete().eq('id', id);
    if (!error) {
      setCodes(codes.filter(c => c.id !== id));
    }
  };

  return (
    <div className="marketing-page">
      <div className="marketing-page__header">
        <div>
          <h1 className="marketing-page__title">Códigos de Descuento</h1>
          <p className="marketing-page__subtitle">Crea y gestiona códigos promocionales para tus clientes</p>
        </div>
        <button className="marketing-primary-btn" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Crear código
        </button>
      </div>
      <div className="marketing-page__content">
        {showForm && (
          <div className="marketing-card marketing-card--highlight">
            <div className="marketing-card__header"><Tag size={20} /><h2>Nuevo código</h2></div>
            <div className="marketing-card__body">
              <div className="marketing-form-grid">
                <div className="marketing-field">
                  <label>Código</label>
                  <input type="text" className="marketing-input" placeholder="Ej: VERANO2026" value={fCode} onChange={e => setFCode(e.target.value.toUpperCase())} style={{ textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700 }} />
                </div>
                <div className="marketing-field">
                  <label>Tipo</label>
                  <div className="marketing-type-toggle">
                    <button className={`marketing-type-btn ${fType === 'percent' ? 'active' : ''}`} onClick={() => setFType('percent')}><Percent size={16} /> %</button>
                    <button className={`marketing-type-btn ${fType === 'fixed' ? 'active' : ''}`} onClick={() => setFType('fixed')}><DollarSign size={16} /> $</button>
                  </div>
                </div>
                <div className="marketing-field">
                  <label>{fType === 'percent' ? 'Porcentaje' : 'Monto ($MXN)'}</label>
                  <input type="number" className="marketing-input" value={fValue} onChange={e => setFValue(e.target.value)} min={1} />
                </div>
                <div className="marketing-field">
                  <label>Pedido mínimo ($MXN)</label>
                  <input type="number" className="marketing-input" placeholder="0" value={fMin} onChange={e => setFMin(e.target.value)} />
                </div>
                <div className="marketing-field">
                  <label>Límite de usos</label>
                  <input type="number" className="marketing-input" placeholder="Sin límite" value={fLimit} onChange={e => setFLimit(e.target.value)} />
                </div>
                <div className="marketing-field">
                  <label>Expira</label>
                  <input type="date" className="marketing-input" value={fExpires} onChange={e => setFExpires(e.target.value)} />
                </div>
              </div>
              <div className="marketing-form-actions">
                <button className="marketing-secondary-btn" onClick={() => setShowForm(false)}>Cancelar</button>
                <button className="marketing-primary-btn" onClick={handleCreate}>Crear código</button>
              </div>
            </div>
          </div>
        )}
        <div className="marketing-card">
          <div className="marketing-card__header"><Tag size={20} /><h2>Códigos ({codes.filter(c => c.active).length} activos)</h2></div>
          <div className="marketing-card__body" style={{ padding: 0 }}>
            {loading ? (
               <div style={{ padding: '24px', textAlign: 'center', color: '#6b7280' }}>
                 <RefreshCw className="spinner" size={24} style={{ display: 'inline-block', marginBottom: '8px' }}/>
                 <p>Cargando códigos...</p>
               </div>
            ) : (
            <div className="marketing-codes-table">
              <div className="marketing-codes-table__header">
                <span>Código</span><span>Descuento</span><span>Mín.</span><span>Usos</span><span>Expira</span><span>Estado</span><span></span>
              </div>
              {codes.length === 0 && (
                 <div style={{ padding: '24px', textAlign: 'center', color: '#6b7280', gridColumn: '1 / -1' }}>
                   No tienes ningún código creado.
                 </div>
              )}
              {codes.map(c => (
                <div key={c.id} className={`marketing-codes-table__row ${!c.active ? 'marketing-codes-table__row--inactive' : ''}`}>
                  <span className="marketing-codes-table__code">
                    <code>{c.code}</code>
                    <button className="marketing-copy-btn" onClick={() => handleCopy(c.code, c.id)}>{copiedId === c.id ? <Check size={12} /> : <Copy size={12} />}</button>
                  </span>
                  <span className="marketing-codes-table__discount">{c.type === 'percent' ? `${c.value}%` : `$${c.value}`}</span>
                  <span>${c.min_order}</span>
                  <span>
                    <span className="marketing-usage-bar"><span className="marketing-usage-bar__fill" style={{ width: `${Math.min((c.used_count / c.usage_limit) * 100, 100)}%` }}></span></span>
                    <span className="marketing-usage-text">{c.used_count}/{c.usage_limit}</span>
                  </span>
                  <span>{c.expires_at || '—'}</span>
                  <span><span className={`marketing-status-badge ${c.active ? 'marketing-status-badge--active' : 'marketing-status-badge--inactive'}`}>{c.active ? 'Activo' : 'Inactivo'}</span></span>
                  <span className="marketing-codes-table__actions">
                    <label className="marketing-mini-switch"><input type="checkbox" checked={c.active} onChange={() => toggleActive(c.id, c.active)} /><span className="marketing-mini-switch-slider"></span></label>
                    <button className="marketing-icon-btn marketing-icon-btn--danger" onClick={() => handleDelete(c.id)}><Trash2 size={14} /></button>
                  </span>
                </div>
              ))}
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
