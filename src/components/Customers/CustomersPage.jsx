import React, { useState, useEffect } from 'react';
import { 
  Search, 
  FileSpreadsheet, 
  Plus, 
  Filter, 
  ArrowUpDown, 
  Info, 
  MoreVertical,
  Check,
  Settings,
  X
} from 'lucide-react';
import db from '../../services/database';
import { useSettings } from '../../contexts/SettingsContext';
import './CustomersPage.css';

export default function CustomersPage() {
  const { settings, updateSettings, loading: settingsLoading } = useSettings();

  const [activeTab, setActiveTab] = useState('Todos');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tiers settings
  const [tierFrecuente, setTierFrecuente] = useState(50);
  const [tierTop, setTierTop] = useState(100);
  const [tierElite, setTierElite] = useState(200);

  const [showTierSettings, setShowTierSettings] = useState(false);
  const [editFrecuente, setEditFrecuente] = useState('50');
  const [editTop, setEditTop] = useState('100');
  const [editElite, setEditElite] = useState('200');

  useEffect(() => {
    if (!settingsLoading && Object.keys(settings).length > 0) {
      if (settings.loyalty_tier_frecuente) setTierFrecuente(Number(settings.loyalty_tier_frecuente));
      if (settings.loyalty_tier_top) setTierTop(Number(settings.loyalty_tier_top));
      if (settings.loyalty_tier_elite) setTierElite(Number(settings.loyalty_tier_elite));
    }
  }, [settings, settingsLoading]);

  useEffect(() => {
    db.customers.getAll()
      .then(data => {
        setCustomers(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching customers:', err);
        setLoading(false);
      });
  }, []);

  const getCalculatedSegment = (points = 0) => {
    if (points >= tierElite) return 'Comprador Élite';
    if (points >= tierTop) return 'Comprador Top';
    if (points >= tierFrecuente) return 'Comprador Frecuente';
    if (points > 0) return 'Comprador';
    return 'Sin pedidos';
  };

  const filteredCustomers = customers.filter(c => {
    if (activeTab === 'Todos') return true;
    return getCalculatedSegment(c.points || 0) === activeTab;
  });

  const handleOpenSettings = () => {
    setEditFrecuente(String(tierFrecuente));
    setEditTop(String(tierTop));
    setEditElite(String(tierElite));
    setShowTierSettings(true);
  };

  const handleSaveSettings = () => {
    setTierFrecuente(Number(editFrecuente));
    setTierTop(Number(editTop));
    setTierElite(Number(editElite));
    updateSettings({
      loyalty_tier_frecuente: editFrecuente,
      loyalty_tier_top: editTop,
      loyalty_tier_elite: editElite
    });
    setShowTierSettings(false);
  };

  const getSegmentClass = (segment) => {
    switch (segment) {
      case 'Sin pedidos': return 'customer-segment-badge--gray';
      case 'Comprador': return 'customer-segment-badge--blue';
      case 'Comprador Frecuente': return 'customer-segment-badge--blue';
      case 'Comprador Top': return 'customer-segment-badge--purple';
      case 'Comprador Élite': return 'customer-segment-badge--gold';
      default: return 'customer-segment-badge--gray';
    }
  };

  // Función para determinar el estilo del "Estado"
  const getStatusDotClass = (status) => {
    if (status === 'En riesgo') return 'customer-status__dot--risk';
    if (status === 'Inactivo') return 'customer-status__dot--inactive';
    return 'customer-status__dot--active'; // Por si en el futuro hay activos
  };

  return (
    <div className="customers-page">
      {/* HEADER SUPERIOR */}
      <div className="customers-page__header">
        <h1 className="customers-page__title">Clientes</h1>
        <div className="customers-page__actions">
          <button className="customers-btn-outline">
            <Search size={16} /> Buscar
          </button>
          <button className="customers-btn-outline" style={{color: '#16a34a'}}>
            <FileSpreadsheet size={16} color="#16a34a" /> Importar/ Exportar
          </button>
          <button className="customers-btn-primary">
            <Plus size={18} /> Nuevo cliente
          </button>
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL (Tarjeta Blanca) */}
      <div className="customers-page__content">
        
        {/* SUBHEADER (Filtros y Resumen) */}
        <div className="customers-page__filters">
          <div className="customers-page__filters-left">
            <div className="customers-filter-icon">
              <Filter size={16} /> Filtro
            </div>
            
            <button 
              className={`customers-pill ${activeTab === 'Todos' ? 'customers-pill--active' : ''}`}
              onClick={() => setActiveTab('Todos')}
            >
              {activeTab === 'Todos' && <Check size={14} />} Todos
            </button>
            <button 
              className={`customers-pill ${activeTab === 'Comprador Élite' ? 'customers-pill--active' : ''}`}
              onClick={() => setActiveTab('Comprador Élite')}
            >
              {activeTab === 'Comprador Élite' && <Check size={14} />} Comprador Élite
            </button>
            <button 
              className={`customers-pill ${activeTab === 'Comprador Top' ? 'customers-pill--active' : ''}`}
              onClick={() => setActiveTab('Comprador Top')}
            >
              {activeTab === 'Comprador Top' && <Check size={14} />} Comprador Top
            </button>
            <button 
              className={`customers-pill ${activeTab === 'Comprador Frecuente' ? 'customers-pill--active' : ''}`}
              onClick={() => setActiveTab('Comprador Frecuente')}
            >
              {activeTab === 'Comprador Frecuente' && <Check size={14} />} Comprador Frecuente
            </button>
            <button 
              className="customers-pill"
              onClick={handleOpenSettings}
              title="Configurar Niveles"
              style={{ padding: '0 8px', marginLeft: 'auto' }}
            >
              <Settings size={16} />
            </button>
          </div>

          <div className="customers-page__total">
            Total de clientes: {filteredCustomers.length}
          </div>
        </div>

        {/* CONTENEDOR DE LA TABLA */}
        <div className="customers-table-container">
          <table className="customers-table">
            <thead>
              <tr>
                <th>
                  <div>CLIENTE <ArrowUpDown size={12} /></div>
                </th>
                <th>CANAL DE REGISTRO</th>
                <th>
                  <div>PUNTOS DE FIDELIDAD <ArrowUpDown size={12} /></div>
                </th>
                <th>
                  <div>TOTAL DE PEDIDOS <ArrowUpDown size={12} /></div>
                </th>
                <th>
                  <div>SEGMENTO DE CLIENTE <Info size={12} /></div>
                </th>
                <th>
                  <div>ESTADO DE CLIENTE <Info size={12} /></div>
                </th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" style={{textAlign:'center', padding: '20px'}}>Cargando clientes...</td></tr>
              ) : filteredCustomers.length === 0 ? (
                <tr><td colSpan="7" style={{textAlign:'center', padding: '20px'}}>No hay clientes en este segmento.</td></tr>
              ) : filteredCustomers.map((customer) => {
                const calculatedSegment = getCalculatedSegment(customer.points || 0);
                return (
                <tr key={customer.id}>
                  {/* Celda: Cliente multilínea */}
                  <td>
                    <div className="customer-cell-client">
                      <span className="customer-cell-client__name">{customer.name}</span>
                      <span className="customer-cell-client__phone">{customer.phone}</span>
                    </div>
                  </td>
                  
                  {/* Celda: Canal */}
                  <td>{customer.channel}</td>
                  
                  {/* Celda: Puntos */}
                  <td>{customer.points}</td>
                  
                  {/* Celda: Total Pedidos */}
                  <td>{customer.orders_count}</td>
                  
                  {/* Celda: Segmento (Pill Badge coloreada) */}
                  <td>
                    <span className={`customer-segment-badge ${getSegmentClass(calculatedSegment)}`}>
                      {calculatedSegment}
                    </span>
                  </td>
                  
                  {/* Celda: Estado (Punto + Texto) */}
                  <td>
                    <div className="customer-status">
                      <div className={`customer-status__dot ${getStatusDotClass(customer.status)}`}></div>
                      <span>{customer.status}</span>
                    </div>
                  </td>

                  {/* Celda: Opciones (3 puntitos) */}
                  <td style={{textAlign: 'right'}}>
                    <button className="customer-cell-actions">
                      <MoreVertical size={16} />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

      </div>

      {showTierSettings && (
        <div className="loyalty-panel-overlay" onClick={() => setShowTierSettings(false)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end' }}>
          <div className="loyalty-panel" onClick={e => e.stopPropagation()} style={{ width: '400px', backgroundColor: 'white', height: '100%', padding: '24px', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
            <div className="loyalty-panel__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>Niveles de Cliente</h3>
              <button onClick={() => setShowTierSettings(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '24px' }}>
              Define la cantidad de puntos acumulados necesarios para que un cliente alcance cada nivel.
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px' }}>Puntos para Frecuente</label>
              <input type="number" value={editFrecuente} onChange={e => setEditFrecuente(e.target.value)} style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px' }} />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px' }}>Puntos para Top</label>
              <input type="number" value={editTop} onChange={e => setEditTop(e.target.value)} style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px' }} />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px' }}>Puntos para Élite</label>
              <input type="number" value={editElite} onChange={e => setEditElite(e.target.value)} style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px' }} />
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
              <button onClick={handleSaveSettings} style={{ flex: 1, padding: '10px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}>
                Guardar
              </button>
              <button onClick={() => setShowTierSettings(false)} style={{ flex: 1, padding: '10px', backgroundColor: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
