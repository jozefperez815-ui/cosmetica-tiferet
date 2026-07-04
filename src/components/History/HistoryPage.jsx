import React, { useState, useEffect } from 'react';
import {
  Calendar,
  ChevronDown,
  LayoutGrid,
  RefreshCw,
  Search,
  FileSpreadsheet,
  Filter,
  Calculator,
  Info,
  Eye,
  Armchair,
  MessageCircle,
  Clock
} from 'lucide-react';
import OrderDetailsPanel from '../Orders/OrderDetailsPanel';
import TableDetailsPanel from '../Orders/Tables/TableDetailsPanel';
import PrintableTicket from '../Orders/PrintableTicket';
import DeleteConfirmModal from '../Orders/DeleteConfirmModal';
import { useTicketPrinter } from '../../hooks/useTicketPrinter';

import useOrders from '../../hooks/useOrders';
import './HistoryPage.css';

export default function HistoryPage() {
  const { 
    orders, fetchOrders, loading,
    advanceStatus, togglePayment, finalizeOrder, cancelOrder, deleteOrder 
  } = useOrders({ skipInitialFetch: true });
  const [activeTab, setActiveTab] = useState('Todo');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [printingOrder, setPrintingOrder] = useState(null);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const printerState = useTicketPrinter();

  // Generar string de fecha local YYYY-MM-DD
  const getLocalDateStr = (d = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Fecha por defecto: Hoy (local)
  const todayStr = getLocalDateStr();
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [minDate, setMinDate] = useState(todayStr);
  const [datePreset, setDatePreset] = useState('today');
  const [presetDropdownOpen, setPresetDropdownOpen] = useState(false);
  const presetDropdownRef = React.useRef(null);

  const DATE_PRESETS = [
    { id: 'today', label: 'Hoy' },
    { id: 'yesterday', label: 'Ayer' },
    { id: 'last7', label: 'Últimos 7 días' },
    { id: 'last14', label: 'Últimos 14 días' },
    { id: 'last30', label: 'Últimos 30 días' },
    { id: 'custom', label: 'Personalizado' },
  ];

  const getDateRange = (presetId) => {
    const today = new Date();
    const toStr = (d) => getLocalDateStr(d);
    switch (presetId) {
      case 'today':
        return { start: toStr(today), end: toStr(today) };
      case 'yesterday': {
        const y = new Date(today);
        y.setDate(y.getDate() - 1);
        return { start: toStr(y), end: toStr(y) };
      }
      case 'last7': {
        const d = new Date(today);
        d.setDate(d.getDate() - 6);
        return { start: toStr(d), end: toStr(today) };
      }
      case 'last14': {
        const d = new Date(today);
        d.setDate(d.getDate() - 13);
        return { start: toStr(d), end: toStr(today) };
      }
      case 'last30': {
        const d = new Date(today);
        d.setDate(d.getDate() - 29);
        return { start: toStr(d), end: toStr(today) };
      }
      default:
        return null;
    }
  };

  const handlePresetChange = (presetId) => {
    setDatePreset(presetId);
    setPresetDropdownOpen(false);
    const range = getDateRange(presetId);
    if (range) {
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    if (!presetDropdownOpen) return;
    const handleClick = (e) => {
      if (presetDropdownRef.current && !presetDropdownRef.current.contains(e.target)) {
        setPresetDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [presetDropdownOpen]);

  useEffect(() => {
    // Obtener la fecha del primer pedido histórico para limitar el calendario
    import('../../services/database').then((dbModule) => {
      dbModule.default.orders.getFirstOrderDate().then((dateStr) => {
        setMinDate(dateStr);
      }).catch(console.error);
    });
  }, []);

  useEffect(() => {
    fetchOrders({ startDate, endDate });
  }, [fetchOrders, startDate, endDate]);

  // Filtrar pedidos según origen (simulación básica basada en el mockup)
  const filteredOrders = orders.filter(o => {
    if (activeTab === 'PDV / WEB') return o.source === 'pdv' || o.source === 'web';
    if (activeTab === 'Aplicaciones') return o.source === 'whatsapp';
    return true; // 'Todo'
  });

  // Agrupar pedidos de mesas por número de ticket
  const groupedOrdersMap = new Map();
  filteredOrders.forEach(order => {
    if (order.type === 'mesas' && order.order_number) {
      const key = order.order_number;
      if (groupedOrdersMap.has(key)) {
        groupedOrdersMap.get(key).push(order);
      } else {
        groupedOrdersMap.set(key, [order]);
      }
    } else {
      groupedOrdersMap.set(order.id, [order]);
    }
  });

  const displayOrders = Array.from(groupedOrdersMap.values()).map(group => {
    if (group.length === 1) return group[0];
    const sortedGroup = [...group].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const firstOrder = sortedGroup[0];
    const lastOrder = sortedGroup[sortedGroup.length - 1];
    
    return {
      isGroup: true,
      id: `group-${firstOrder.order_number}`,
      order_number: firstOrder.order_number,
      type: 'mesas',
      source: firstOrder.source,
      reference: firstOrder.reference || `Mesa`,
      created_at: firstOrder.created_at,
      updated_at: lastOrder.updated_at,
      status: firstOrder.status,
      payment_status: sortedGroup.every(o => o.payment_status === 'paid') ? 'paid' : 'unpaid',
      total: sortedGroup.reduce((sum, o) => sum + (o.total || 0), 0),
      orders: sortedGroup
    };
  });

  const totalAmount = displayOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  // Funciones de formateo de fecha (ej. "01/04/26 10:16")
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${mins}`;
  };

  // Renderizar Insignias de Estado
  const renderStatusBadge = (status) => {
    const map = {
      pending: { label: 'Pendiente', class: 'history-badge--orange' },
      preparation: { label: 'En preparación', class: 'history-badge--blue' },
      ready: { label: 'Listo', class: 'history-badge--blue' },
      onTheWay: { label: 'En camino', class: 'history-badge--blue' },
      delivered: { label: 'Entregado', class: 'history-badge--green' },
      cancelled: { label: 'Anulado', class: 'history-badge--light-red' },
    };
    const s = map[status] || map.pending;
    return <span className={`history-badge ${s.class}`}>{s.label}</span>;
  };

  const renderPaymentBadge = (paymentStatus) => {
    const map = {
      paid: { label: 'Pagado', class: 'history-badge--green' },
      unpaid: { label: 'No pagado', class: 'history-badge--orange' },
      partial: { label: 'Parcial', class: 'history-badge--blue' },
    };
    const p = map[paymentStatus] || map.unpaid;
    return <span className={`history-badge ${p.class}`}>{p.label}</span>;
  };

  const renderSourceBadge = (source) => {
    const label = source === 'pdv' ? 'POS' : source === 'whatsapp' ? 'APP' : source.toUpperCase();
    return <span className="history-badge history-badge--outline">{label}</span>;
  };

  return (
    <div className="history-page">
      {/* HEADER SUPERIOR */}
      <div className="history-page__header">
        <h1 className="history-page__title">Historial de pedidos</h1>
        
        <div className="history-page__toolbar">
          <div className="history-page__date-filters">
            {/* Dropdown de preset de fechas */}
            <div className="history-date-preset" ref={presetDropdownRef}>
              <button 
                className="history-date-preset__trigger"
                onClick={() => setPresetDropdownOpen(!presetDropdownOpen)}
              >
                <Calendar size={15} />
                <span>{DATE_PRESETS.find(p => p.id === datePreset)?.label || 'Hoy'}</span>
                <ChevronDown size={14} className={presetDropdownOpen ? 'history-date-preset__chevron--open' : ''} />
              </button>
              {presetDropdownOpen && (
                <div className="history-date-preset__dropdown">
                  {DATE_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      className={`history-date-preset__option ${datePreset === preset.id ? 'history-date-preset__option--active' : ''}`}
                      onClick={() => handlePresetChange(preset.id)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Rango de fechas visible */}
            {datePreset === 'custom' ? (
              <>
                <div className="history-page__date-control" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input 
                    type="date" 
                    value={startDate}
                    min={minDate}
                    max={endDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="history-page__date-input"
                    style={{ border: 'none', background: 'transparent', color: '#334155', fontWeight: 500, fontSize: '13px', outline: 'none' }}
                  />
                </div>
                <span className="history-page__date-control--text" style={{ margin: '0 4px' }}>—</span>
                <div className="history-page__date-control" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input 
                    type="date" 
                    value={endDate}
                    min={startDate}
                    max={todayStr}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="history-page__date-input"
                    style={{ border: 'none', background: 'transparent', color: '#334155', fontWeight: 500, fontSize: '13px', outline: 'none' }}
                  />
                </div>
              </>
            ) : (
              <span className="history-date-preset__range-label">
                {startDate === endDate 
                  ? new Date(startDate + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
                  : `${new Date(startDate + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })} - ${new Date(endDate + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}`
                }
              </span>
            )}
          </div>

          <div className="history-page__actions">
            <button className="history-page__icon-btn" title="Vista">
              <LayoutGrid size={18} />
            </button>
            <button className="history-page__icon-btn history-page__icon-btn--whatsapp" title="Reporte WhatsApp">
              <MessageCircle size={16} />
              Reporte
            </button>
            <button className="history-page__icon-btn" title="Recargar" onClick={() => fetchOrders({ startDate, endDate })}>
              <RefreshCw size={18} />
            </button>
            <button className="history-page__icon-btn" title="Buscar">
              <Search size={18} />
            </button>
            <button className="history-page__icon-btn history-page__icon-btn--excel" title="Exportar Excel">
              <FileSpreadsheet size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* SUB-HEADER (Filtros y Resumen) */}
      <div className="history-page__subheader">
        <div className="history-page__status-filters">
          <Filter size={16} className="history-page__filter-icon" />
          <button 
            className={`history-page__pill ${activeTab === 'Todo' ? 'history-page__pill--active' : ''}`}
            onClick={() => setActiveTab('Todo')}
          >
            {activeTab === 'Todo' && <span style={{fontSize: '14px'}}>✓</span>} Todo
          </button>
          <button 
            className={`history-page__pill ${activeTab === 'PDV / WEB' ? 'history-page__pill--active' : ''}`}
            onClick={() => setActiveTab('PDV / WEB')}
          >
            {activeTab === 'PDV / WEB' && <span style={{fontSize: '14px'}}>✓</span>} PDV / WEB
          </button>
          <button 
            className={`history-page__pill ${activeTab === 'Aplicaciones' ? 'history-page__pill--active' : ''}`}
            onClick={() => setActiveTab('Aplicaciones')}
          >
            {activeTab === 'Aplicaciones' && <span style={{fontSize: '14px'}}>✓</span>} Aplicaciones
          </button>
        </div>

        <div className="history-page__summary">
          <button className="history-page__summary-btn">
            <Calculator size={16} />
            Resumen de caja
            <ChevronDown size={14} />
          </button>
          
          <div className="history-page__summary-info">
            <Info size={16} />
            <span>Pedidos: <strong>{displayOrders.length}</strong></span>
            <span>Total: <strong>MXN {totalAmount.toFixed(2)}</strong></span>
            <Eye size={16} className="history-page__summary-eye" />
          </div>
        </div>
      </div>

      {/* TABLA DE RESULTADOS */}
      <div className="history-page__content">
        <table className="history-table">
          <thead>
            <tr>
              <th>ESTADO</th>
              <th>ORIGEN</th>
              <th>FECHA CREACIÓN/CIERRE</th>
              <th>CLIENTE</th>
              <th>ESTADO DE PAGO <Info size={12} style={{marginLeft: 4, verticalAlign: 'middle'}}/></th>
              <th style={{textAlign: 'right'}}>TOTAL <Info size={12} style={{marginLeft: 4, verticalAlign: 'middle'}}/></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" style={{textAlign: 'center', padding: '40px', color: '#64748b'}}>Cargando historial...</td></tr>
            ) : displayOrders.length === 0 ? (
              <tr><td colSpan="6" style={{textAlign: 'center', padding: '40px', color: '#64748b'}}>No hay pedidos registrados</td></tr>
            ) : (
              displayOrders.map(order => {
                const isCancelled = order.status === 'cancelled';
                
                return (
                  <tr key={order.id} onClick={() => setSelectedOrder(order)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="history-cell-status">
                        <span className="history-cell-status-num">#{order.order_number}</span>
                        {order.type === 'mesas' ? (
                          <Armchair size={16} className="history-cell__icon" />
                        ) : (
                          <LayoutGrid size={16} className="history-cell__icon" style={{opacity: 0.5}} />
                        )}
                        {renderStatusBadge(order.status)}
                      </div>
                    </td>
                    <td>
                      {renderSourceBadge(order.source)}
                    </td>
                    <td>
                      <div className="history-cell-date">
                        <div className="history-cell-date__row">
                          <Calendar size={12} />
                          <span>{formatDate(order.created_at)}</span>
                        </div>
                        <div className="history-cell-date__row">
                          <Clock size={12} />
                          <span>{formatDate(order.updated_at || order.created_at)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="history-cell-client">
                        {order.type === 'mesas' && <Armchair size={16} className="history-cell__icon" />}
                        <span style={{color: '#64748b', fontWeight: 500}}>
                          {order.type === 'mesas' ? (order.reference || 'Mesa') : (order.customer_name || 'Mostrador')}
                        </span>
                      </div>
                    </td>
                    <td>
                      {renderPaymentBadge(order.payment_status)}
                    </td>
                    <td style={{textAlign: 'right'}}>
                      <span className={`history-cell-total ${isCancelled ? 'history-cell-total--strike' : ''}`}>
                        MXN {(order.total || 0).toFixed(2)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* FOOTER PAGINACIÓN */}
      <div className="history-page__footer">
        <span>Elementos por página:</span>
        <select className="history-page__select" defaultValue="25">
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
        <span>1-{displayOrders.length || 1} of {displayOrders.length || 1}</span>
        <div className="history-page__pagination-controls">
          <button title="Primera">|&lt;</button>
          <button title="Anterior">&lt;</button>
          <button title="Siguiente">&gt;</button>
          <button title="Última">&gt;|</button>
        </div>
      </div>

      {/* Side Panel for details */}
      {selectedOrder?.isGroup ? (
        <TableDetailsPanel
          table={{ id: selectedOrder.orders[0].table_id, name: selectedOrder.reference.replace('Mesa ', '') }}
          orders={selectedOrder.orders}
          onClose={() => setSelectedOrder(null)}
          isHistory={true}
        />
      ) : (
        <OrderDetailsPanel
          order={selectedOrder ? orders.find(o => o.id === selectedOrder.id) || selectedOrder : null}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={advanceStatus}
          onPaymentChange={togglePayment}
          onFinalize={finalizeOrder}
          onPrint={(type = 'customer') => {
            if (type === 'pdf') {
              setPrintingOrder(selectedOrder);
              setTimeout(() => {
                const originalTitle = document.title;
                document.title = `MX-${selectedOrder.order_number || 'TICKET'}`;
                window.print();
                document.title = originalTitle;
                setPrintingOrder(null);
              }, 100);
            } else if (printerState.isConnected) {
              printerState.printOrder(selectedOrder, type);
            } else {
              alert('Conecte la impresora primero o instale el Print Daemon.');
            }
          }}
          onCancel={cancelOrder}
          onDelete={(id) => {
            setOrderToDelete(id);
            setSelectedOrder(null);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!orderToDelete}
        onClose={() => setOrderToDelete(null)}
        onConfirm={async () => {
          if (orderToDelete) {
            await deleteOrder(orderToDelete);
            setOrderToDelete(null);
          }
        }}
      />

      {/* Printable Ticket Container */}
      <div id="printable-ticket-container">
        <PrintableTicket order={printingOrder} />
      </div>
    </div>
  );
}
