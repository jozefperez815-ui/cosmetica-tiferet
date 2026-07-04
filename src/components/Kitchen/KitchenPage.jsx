import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Clock, ChefHat, PlayCircle, CheckCircle2 } from 'lucide-react';
import './KitchenPage.css';

import useOrders from '../../hooks/useOrders';

const STATUS_MAP = {
  pending: 'Pendiente',
  preparation: 'En curso',
  ready: 'Finalizado',
  delivered: 'Finalizado',
};

export default function KitchenPage() {
  const { orders: allOrders, loading, advanceStatus, fetchOrders } = useOrders();

  // Filter orders for the kitchen view
  const orders = allOrders.filter(o => !['delivered', 'cancelled'].includes(o.status) || o.status === 'ready');

  const pendingOrders = orders.filter(o => o.status === 'pending');
  const inProgressOrders = orders.filter(o => o.status === 'preparation');
  const doneOrders = orders.filter(o => ['ready', 'onTheWay'].includes(o.status));

  const getTimeSince = (dateStr) => {
    if (!dateStr) return '';
    const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    if (mins < 1) return 'Ahora';
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  };

  const getTimerClass = (dateStr) => {
    if (!dateStr) return '';
    const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
    if (mins > 30) return 'kitchen-card__timer--danger';
    if (mins > 15) return 'kitchen-card__timer--warning';
    return '';
  };

  const getTypeLabel = (type) => {
    const m = { mostrador: 'Mostrador', domicilio: 'Domicilio', mesas: 'Mesa' };
    return m[type] || type;
  };

  const renderCard = (order, column) => (
    <div key={order.id} className="kitchen-card">
      <div className="kitchen-card__top">
        <span className="kitchen-card__order-num">#{order.order_number}</span>
        <span className="kitchen-card__type-badge">{getTypeLabel(order.type)}</span>
      </div>
      <div className="kitchen-card__items">
        {(order.items || []).length > 0 ? (
          order.items.map((item, i) => (
            <div key={i} className="kitchen-card__item">
              <span className="kitchen-card__item-qty">{item.quantity}x</span>
              <span>{item.product_name}</span>
            </div>
          ))
        ) : (
          <div className="kitchen-card__item" style={{ color: 'var(--text-muted)' }}>
            Sin artículos
          </div>
        )}
      </div>
      <div className="kitchen-card__bottom">
        <span className={`kitchen-card__timer ${getTimerClass(order.created_at)}`}>
          <Clock size={12} /> {getTimeSince(order.created_at)}
        </span>
        {column === 'pending' && (
          <button
            className="kitchen-card__action-btn kitchen-card__action-btn--start"
            onClick={() => advanceStatus(order.id, 'preparation')}
          >
            <PlayCircle size={12} style={{ marginRight: 4 }} /> Preparar
          </button>
        )}
        {column === 'progress' && (
          <button
            className="kitchen-card__action-btn kitchen-card__action-btn--finish"
            onClick={() => advanceStatus(order.id, 'ready')}
          >
            <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Listo
          </button>
        )}
        {column === 'done' && (
          <button
            className="kitchen-card__action-btn kitchen-card__action-btn--finish"
            onClick={() => advanceStatus(order.id, 'delivered')}
          >
            Entregar
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="kitchen-page">
      <div className="kitchen-page__header">
        <h1 className="kitchen-page__title">Cocina</h1>
        <div className="kitchen-page__toolbar">
          <button className="kitchen-page__toolbar-btn" onClick={fetchOrders}>
            <RefreshCw size={16} /> Actualizar
          </button>
        </div>
      </div>

      <div className="kitchen-board">
        {/* Pending Column */}
        <div className="kitchen-column">
          <div className="kitchen-column__header">
            <span className="kitchen-column__title">
              Pendiente
              <span className="kitchen-column__count kitchen-column__count--pending">
                {pendingOrders.length}
              </span>
            </span>
          </div>
          <div className="kitchen-column__list">
            {loading ? (
              <div className="kitchen-column-empty">Cargando...</div>
            ) : pendingOrders.length === 0 ? (
              <div className="kitchen-column-empty">Sin pedidos pendientes</div>
            ) : (
              pendingOrders.map(o => renderCard(o, 'pending'))
            )}
          </div>
        </div>

        {/* In Progress Column */}
        <div className="kitchen-column">
          <div className="kitchen-column__header">
            <span className="kitchen-column__title">
              En curso
              <span className="kitchen-column__count kitchen-column__count--progress">
                {inProgressOrders.length}
              </span>
            </span>
          </div>
          <div className="kitchen-column__list">
            {loading ? (
              <div className="kitchen-column-empty">Cargando...</div>
            ) : inProgressOrders.length === 0 ? (
              <div className="kitchen-column-empty">Sin pedidos en preparación</div>
            ) : (
              inProgressOrders.map(o => renderCard(o, 'progress'))
            )}
          </div>
        </div>

        {/* Done Column */}
        <div className="kitchen-column">
          <div className="kitchen-column__header">
            <span className="kitchen-column__title">
              Finalizado
              <span className="kitchen-column__count kitchen-column__count--done">
                {doneOrders.length}
              </span>
            </span>
          </div>
          <div className="kitchen-column__list">
            {loading ? (
              <div className="kitchen-column-empty">Cargando...</div>
            ) : doneOrders.length === 0 ? (
              <div className="kitchen-column-empty">Sin pedidos listos</div>
            ) : (
              doneOrders.map(o => renderCard(o, 'done'))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
