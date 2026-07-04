import React, { useState, useEffect } from 'react';
import { Award, Gift, Plus, Edit2, Trash2, X, ChevronRight, Users, CheckCircle, Phone, ShoppingBag, Search } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import db from '../../services/database';
import './LoyaltyPage.css';

export default function LoyaltyPage() {
  const { settings, updateSettings, loading } = useSettings();
  const [activeTab, setActiveTab] = useState('programa');
  const [programActive, setProgramActive] = useState(true);

  // Points config
  const [spendAmount, setSpendAmount] = useState('100.00');
  const [pointsEarned, setPointsEarned] = useState('2');

  // Welcome Points config
  const [newCustomerActive, setNewCustomerActive] = useState(true);
  const [newCustomerPoints, setNewCustomerPoints] = useState('8');

  // Load loyalty settings from context
  useEffect(() => {
    if (!loading && Object.keys(settings).length > 0) {
      if (settings.loyalty_spend_amount) setSpendAmount(settings.loyalty_spend_amount);
      if (settings.loyalty_points_earned) setPointsEarned(settings.loyalty_points_earned);
      if (settings.loyalty_active !== undefined) setProgramActive(settings.loyalty_active === 'true');
      if (settings.loyalty_new_customer_active !== undefined) setNewCustomerActive(settings.loyalty_new_customer_active === 'true');
      if (settings.loyalty_new_customer_points) setNewCustomerPoints(settings.loyalty_new_customer_points);
    }
  }, [settings, loading]);

  // Edit panel
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [editSpend, setEditSpend] = useState('100.00');
  const [editPoints, setEditPoints] = useState('2');
  const [editNewPoints, setEditNewPoints] = useState('8');

  // Rewards
  const [rewards, setRewards] = useState([
    { id: 1, points: 35, discount: 5 },
    { id: 2, points: 60, discount: 10 },
    { id: 3, points: 250, discount: 25 },
  ]);

  // Create reward
  const [showCreateReward, setShowCreateReward] = useState(false);
  const [newRewardPoints, setNewRewardPoints] = useState('');
  const [newRewardDiscount, setNewRewardDiscount] = useState('');

  // Edit reward
  const [editingReward, setEditingReward] = useState(null);
  const [editRewardPoints, setEditRewardPoints] = useState('');
  const [editRewardDiscount, setEditRewardDiscount] = useState('');

  // Participants (customers from DB)
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (activeTab === 'participantes') {
      setLoadingCustomers(true);
      db.customers.getAll()
        .then(data => setCustomers(data))
        .catch(console.error)
        .finally(() => setLoadingCustomers(false));
    }
  }, [activeTab]);

  const filteredCustomers = customers.filter(c => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (c.name || '').toLowerCase().includes(q) || (c.phone || '').includes(q);
  });

  const handleOpenEditPoints = () => {
    setEditSpend(spendAmount);
    setEditPoints(pointsEarned);
    setEditNewPoints(newCustomerPoints);
    setShowEditPanel(true);
    setShowCreateReward(false);
    setEditingReward(null);
  };

  const saveSetting = (key, value) => {
    updateSettings({ [key]: value }).catch(console.error);
  };

  const handleSavePoints = () => {
    setSpendAmount(editSpend);
    setPointsEarned(editPoints);
    setNewCustomerPoints(editNewPoints);
    saveSetting('loyalty_spend_amount', editSpend);
    saveSetting('loyalty_points_earned', editPoints);
    saveSetting('loyalty_new_customer_points', editNewPoints);
    setShowEditPanel(false);
  };

  const handleCreateReward = () => {
    if (!newRewardPoints || !newRewardDiscount) return;
    setRewards([...rewards, {
      id: Date.now(),
      points: Number(newRewardPoints),
      discount: Number(newRewardDiscount),
    }]);
    setNewRewardPoints('');
    setNewRewardDiscount('');
    setShowCreateReward(false);
  };

  const handleOpenEditReward = (reward) => {
    setEditingReward(reward.id);
    setEditRewardPoints(String(reward.points));
    setEditRewardDiscount(String(reward.discount));
    setShowEditPanel(false);
    setShowCreateReward(false);
  };

  const handleSaveEditReward = () => {
    setRewards(rewards.map(r =>
      r.id === editingReward
        ? { ...r, points: Number(editRewardPoints), discount: Number(editRewardDiscount) }
        : r
    ));
    setEditingReward(null);
  };

  const handleDeleteReward = (id) => {
    setRewards(rewards.filter(r => r.id !== id));
  };

  return (
    <div className="loyalty-page">
      <div className="loyalty-page__main">
        <h1 className="loyalty-page__title">Programa de Fidelidad</h1>

        {/* Tabs */}
        <div className="loyalty-tabs">
          <button
            className={`loyalty-tab ${activeTab === 'programa' ? 'loyalty-tab--active' : ''}`}
            onClick={() => setActiveTab('programa')}
          >
            <Award size={16} /> Programa
          </button>
          <button
            className={`loyalty-tab ${activeTab === 'participantes' ? 'loyalty-tab--active' : ''}`}
            onClick={() => setActiveTab('participantes')}
          >
            <Users size={16} /> Participantes
          </button>
        </div>

        {activeTab === 'programa' && (
          <>
            {/* Status Card */}
            <div className="loyalty-card loyalty-status-card">
              <div className="loyalty-status-card__left">
                <div className="loyalty-status-card__heading">
                  <h2>
                    {programActive ? 'Programa activado' : 'Programa desactivado'}
                  </h2>
                  {programActive && <CheckCircle size={20} className="loyalty-status-card__check" />}
                </div>
                <p className="loyalty-status-card__desc">
                  Incrementa por <strong>5X</strong> la fidelidad de tus clientes.
                </p>
                <button
                  className={`loyalty-status-btn ${programActive ? 'loyalty-status-btn--deactivate' : 'loyalty-status-btn--activate'}`}
                  onClick={() => {
                    const newVal = !programActive;
                    setProgramActive(newVal);
                    saveSetting('loyalty_active', String(newVal));
                  }}
                >
                  {programActive ? 'Desactivar programa' : 'Activar programa'}
                </button>
              </div>
              <div className="loyalty-status-card__right">
                <div className="loyalty-promo-banner">
                  <div className="loyalty-promo-banner__content">
                    <span className="loyalty-promo-banner__icon">🎁</span>
                    <span className="loyalty-promo-banner__text">¡Pide y gana recompensas!</span>
                    <ChevronRight size={18} />
                  </div>
                </div>
              </div>
            </div>

            {/* Points Section */}
            <div className="loyalty-section">
              <div className="loyalty-section__header">
                <h3 className="loyalty-section__title">Forma de ganar puntos</h3>
                <p className="loyalty-section__subtitle">Configura la forma que tienen los clientes de ganar puntos</p>
              </div>
              <div className="loyalty-points-row">
                <div className="loyalty-points-row__content">
                  <span>Cada</span>
                  <strong>MXN {spendAmount}</strong>
                  <span>gastado por pedido</span>
                  <span className="loyalty-points-row__equals">=</span>
                  <span className="loyalty-points-row__points-icon">⊕</span>
                  <strong>{pointsEarned} punto(s)</strong>
                </div>
                <button className="loyalty-edit-btn" onClick={handleOpenEditPoints}>
                  <Edit2 size={14} /> Editar
                </button>
              </div>

              {/* Welcome Bonus Row */}
              <div className="loyalty-points-row" style={{ marginTop: '12px' }}>
                <div className="loyalty-points-row__content" style={{ opacity: newCustomerActive ? 1 : 0.5 }}>
                  <span>Nuevos clientes reciben</span>
                  <span className="loyalty-points-row__points-icon">⊕</span>
                  <strong>{newCustomerPoints} punto(s)</strong>
                  <span>automáticamente al registrar su primer pedido.</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button 
                    className="loyalty-edit-btn" 
                    onClick={() => {
                      const newVal = !newCustomerActive;
                      setNewCustomerActive(newVal);
                      saveSetting('loyalty_new_customer_active', String(newVal));
                    }}
                    style={{ background: newCustomerActive ? '#fee2e2' : '#dcfce7', color: newCustomerActive ? '#dc2626' : '#16a34a' }}
                  >
                    {newCustomerActive ? 'Apagar' : 'Encender'}
                  </button>
                  <button className="loyalty-edit-btn" onClick={handleOpenEditPoints}>
                    <Edit2 size={14} /> Editar
                  </button>
                </div>
              </div>
            </div>

            {/* Rewards Section */}
            <div className="loyalty-section">
              <div className="loyalty-section__header">
                <div>
                  <h3 className="loyalty-section__title">Recompensas</h3>
                  <p className="loyalty-section__subtitle">Configura las recompensas que obtienen cuando gastan sus puntos</p>
                </div>
                <button className="loyalty-create-btn" onClick={() => { setShowCreateReward(true); setShowEditPanel(false); setEditingReward(null); }}>
                  <Plus size={16} /> Crear recompensa
                </button>
              </div>

              {/* Create form inline */}
              {showCreateReward && (
                <div className="loyalty-reward-form">
                  <div className="loyalty-reward-form__fields">
                    <div className="loyalty-reward-form__field">
                      <label>Puntos necesarios</label>
                      <div className="loyalty-input-suffix">
                        <input type="number" value={newRewardPoints} onChange={e => setNewRewardPoints(e.target.value)} placeholder="35" />
                        <span>punto(s)</span>
                      </div>
                    </div>
                    <div className="loyalty-reward-form__field">
                      <label>Descuento</label>
                      <div className="loyalty-input-suffix">
                        <input type="number" value={newRewardDiscount} onChange={e => setNewRewardDiscount(e.target.value)} placeholder="5" min={1} max={100} />
                        <span>%</span>
                      </div>
                    </div>
                  </div>
                  <div className="loyalty-reward-form__actions">
                    <button className="loyalty-save-btn" onClick={handleCreateReward}>Guardar</button>
                    <button className="loyalty-cancel-link" onClick={() => setShowCreateReward(false)}>Cancelar</button>
                  </div>
                </div>
              )}

              <div className="loyalty-rewards-list">
                {rewards.map(r => (
                  <div key={r.id} className="loyalty-reward-row">
                    {editingReward === r.id ? (
                      <div className="loyalty-reward-form loyalty-reward-form--inline">
                        <div className="loyalty-reward-form__fields">
                          <div className="loyalty-reward-form__field">
                            <label>Puntos</label>
                            <div className="loyalty-input-suffix">
                              <input type="number" value={editRewardPoints} onChange={e => setEditRewardPoints(e.target.value)} />
                              <span>punto(s)</span>
                            </div>
                          </div>
                          <div className="loyalty-reward-form__field">
                            <label>Descuento</label>
                            <div className="loyalty-input-suffix">
                              <input type="number" value={editRewardDiscount} onChange={e => setEditRewardDiscount(e.target.value)} min={1} max={100} />
                              <span>%</span>
                            </div>
                          </div>
                        </div>
                        <div className="loyalty-reward-form__actions">
                          <button className="loyalty-save-btn" onClick={handleSaveEditReward}>Guardar</button>
                          <button className="loyalty-cancel-link" onClick={() => setEditingReward(null)}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="loyalty-reward-row__content">
                          <span className="loyalty-reward-row__points-icon">⊕</span>
                          <span>Cada <strong>{r.points} punto(s)</strong></span>
                          <span className="loyalty-reward-row__equals">=</span>
                          <span className="loyalty-reward-row__gift">🎁</span>
                          <strong>{r.discount}% Descuento</strong>
                        </div>
                        <div className="loyalty-reward-row__actions">
                          <button className="loyalty-edit-btn" onClick={() => handleOpenEditReward(r)}>
                            <Edit2 size={14} /> Editar
                          </button>
                          <button className="loyalty-delete-btn" onClick={() => handleDeleteReward(r.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'participantes' && (
          <div className="loyalty-section">
            <div className="loyalty-section__header">
              <div>
                <h3 className="loyalty-section__title">Participantes ({customers.length})</h3>
                <p className="loyalty-section__subtitle">Clientes registrados en tu base de datos</p>
              </div>
            </div>

            <div className="loyalty-search-bar">
              <Search size={16} className="loyalty-search-bar__icon" />
              <input
                type="text"
                className="loyalty-search-bar__input"
                placeholder="Buscar por nombre o teléfono..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>

            {loadingCustomers ? (
              <div style={{ padding: '48px 24px', textAlign: 'center', color: '#a1a1aa' }}>Cargando...</div>
            ) : filteredCustomers.length === 0 ? (
              <div style={{ padding: '48px 24px', textAlign: 'center' }}>
                <Users size={40} style={{ color: '#d4d4d8', marginBottom: 12 }} />
                <p style={{ fontSize: 14, color: '#a1a1aa', margin: 0 }}>
                  {searchQuery ? 'No se encontraron resultados' : 'Sin participantes aún'}
                </p>
              </div>
            ) : (
              <div className="loyalty-participants-table">
                <div className="loyalty-participants-table__header">
                  <span>Cliente</span>
                  <span>Teléfono</span>
                  <span>Pedidos</span>
                  <span>Puntos</span>
                  <span>Último pedido</span>
                  <span>Canal</span>
                </div>
                {filteredCustomers.map(c => (
                  <div key={c.id} className="loyalty-participants-table__row">
                    <span className="loyalty-participants-table__name">
                      <span className="loyalty-participants-table__avatar">{(c.name || '?')[0].toUpperCase()}</span>
                      {c.name || 'Sin nombre'}
                    </span>
                    <span className="loyalty-participants-table__phone">
                      <Phone size={13} /> {c.phone || '—'}
                    </span>
                    <span className="loyalty-participants-table__orders">
                      <ShoppingBag size={13} /> {c.orders_count || 0}
                    </span>
                    <span className="loyalty-participants-table__points">
                      ⊕ {c.points || 0}
                    </span>
                    <span className="loyalty-participants-table__date">
                      {c.last_order_at ? new Date(c.last_order_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </span>
                    <span>
                      <span className={`loyalty-channel-badge ${c.channel === 'POS' ? 'loyalty-channel-badge--pos' : 'loyalty-channel-badge--web'}`}>
                        {c.channel || 'POS'}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side Panel - Edit Points */}
      {showEditPanel && (
        <div className="loyalty-panel-overlay" onClick={() => setShowEditPanel(false)}>
          <div className="loyalty-panel" onClick={e => e.stopPropagation()}>
            <div className="loyalty-panel__header">
              <h3>Forma de ganar puntos</h3>
              <button className="loyalty-panel__close" onClick={() => setShowEditPanel(false)}>
                <X size={20} />
              </button>
            </div>
            <p className="loyalty-panel__desc">El cliente gana puntos por un monto gastado</p>

            <div className="loyalty-panel__field">
              <label>Monto gastado</label>
              <input
                type="text"
                className="loyalty-panel__input"
                value={`MX$${editSpend}`}
                onChange={e => setEditSpend(e.target.value.replace(/[^0-9.]/g, ''))}
              />
            </div>

            <div className="loyalty-panel__field">
              <label>Puntos ganados</label>
              <div className="loyalty-panel__input-suffix">
                <input
                  type="number"
                  className="loyalty-panel__input"
                  value={editPoints}
                  onChange={e => setEditPoints(e.target.value)}
                  min={1}
                />
                <span className="loyalty-panel__suffix">punto(s)</span>
              </div>
            </div>

            <hr style={{ margin: '20px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />

            <p className="loyalty-panel__desc">Puntos que ganan los clientes en su primer pedido</p>

            <div className="loyalty-panel__field">
              <label>Bono de bienvenida</label>
              <div className="loyalty-panel__input-suffix">
                <input
                  type="number"
                  className="loyalty-panel__input"
                  value={editNewPoints}
                  onChange={e => setEditNewPoints(e.target.value)}
                  min={0}
                />
                <span className="loyalty-panel__suffix">punto(s)</span>
              </div>
            </div>

            <div className="loyalty-panel__footer">
              <button className="loyalty-panel__save" onClick={handleSavePoints}>Guardar</button>
              <button className="loyalty-panel__cancel" onClick={() => setShowEditPanel(false)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
