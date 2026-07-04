import React, { useState } from 'react';
import { X, Receipt, DollarSign, Printer, CheckSquare, XCircle, Trash2, Plus, ChefHat, StickyNote } from 'lucide-react';
import PaymentModal from '../PaymentModal';
import { orderStatuses, paymentStatuses } from '../../../data/ordersData';
import '../OrderDetailsPanel.css';

export default function TableDetailsPanel({
  table,
  orders,
  onClose,
  onStatusChange,
  onPaymentChange,
  onFinalize,
  onPrint,
  onCancel,
  onDelete,
  onEdit,
  onNewOrderForTable,
  onPrintUnified,
  onPayAll,
  onClearTable,
  onCancelItem,
  onSavePayment,
  isHistory = false
}) {
  const [expandedOrderId, setExpandedOrderId] = useState(orders.length === 1 ? orders[0].id : null);
  const [paymentViewOrders, setPaymentViewOrders] = useState(null);

  if (!table) return null;

  const totalTableAmount = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const totalTableItems = orders.reduce((sum, o) => sum + (o.items?.reduce((s, i) => s + i.quantity, 0) || 0), 0);
  const allPaidAndReady = orders.length > 0 && orders.every(o => o.payment_status === 'paid' && (o.status === 'ready' || o.status === 'delivered'));

  return (
    <div className="order-details-overlay" onClick={onClose}>
      <div className="order-details-panel" onClick={(e) => e.stopPropagation()} style={{ width: '450px', maxWidth: '90vw' }}>
        {paymentViewOrders ? (
          <PaymentModal
            inline={true}
            total={paymentViewOrders.reduce((sum, o) => sum + (o.total || 0), 0)}
            defaultMethod={paymentViewOrders[0]?.payment_method || 'efectivo'}
            order={paymentViewOrders.length === 1 ? paymentViewOrders[0] : null}
            onClose={() => setPaymentViewOrders(null)}
            onSave={async (details) => {
              if (onSavePayment) {
                for (const o of paymentViewOrders) {
                  await onSavePayment(o.id, { ...details, actionType: paymentViewOrders.length > 1 ? 'pay_and_finalize' : details.actionType });
                }
              }
              setPaymentViewOrders(null);
            }}
          />
        ) : (
          <>
            {/* Header - Información de la Mesa */}
            <div className="odp-header-wrapper" style={{ backgroundColor: 'var(--primary-color)', color: 'white', borderBottom: 'none' }}>
              <div className="odp-header-top">
                <h2 style={{ margin: 0, fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Mesa {table.name}
                </h2>
                <div className="odp-header-actions">
                  <button className="odp-close" onClick={onClose} style={{ color: 'white' }}><X size={20} /></button>
                </div>
              </div>
              <div className="odp-header-date" style={{ color: 'rgba(255,255,255,0.8)' }}>
                <span>{orders.length} pedidos activos</span>
                <span>•</span>
                <span>{totalTableItems} productos en total</span>
              </div>
            </div>

            {/* Lista de Pedidos (Acordeón) */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', backgroundColor: 'var(--bg-main)' }}>
              {[...orders].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((order, index) => {
                const isExpanded = expandedOrderId === order.id;
                
                return (
                  <div key={order.id} style={{ 
                    backgroundColor: 'var(--bg-surface)', 
                    borderRadius: '8px', 
                    marginBottom: '16px',
                    border: isExpanded ? '2px solid var(--primary-color)' : '1px solid var(--border-color)',
                    overflow: 'hidden',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                  }}>
                    {/* Header del Pedido */}
                    <div 
                      style={{ padding: '12px 16px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: isExpanded ? 'rgba(59, 130, 246, 0.05)' : 'transparent' }}
                      onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Tiempo #{index + 1}</span>
                          <span className="odp-order-num">#{order.order_number}</span>
                        </div>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          {order.items?.length || 0} items • MXN {order.total.toFixed(2)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span className="odp-status-badge">{orderStatuses[order.status]?.label}</span>
                        <span className={`odp-payment-badge odp-payment-${order.payment_status}`}>
                          {paymentStatuses[order.payment_status]?.label}
                        </span>
                      </div>
                    </div>

                    {/* Detalles Expandidos */}
                    {isExpanded && (
                      <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)' }}>
                        
                        {/* Lista de Productos del Pedido */}
                        <div className="odp-items-list" style={{ padding: 0, marginBottom: '16px', border: 'none' }}>
                          {order.items?.map((item, idx) => (
                            <div key={idx} className="odp-item-container" style={{ opacity: item.isDeleted ? 0.5 : 1, textDecoration: item.isDeleted ? 'line-through' : 'none' }}>
                              <div className="odp-item">
                                <span className="odp-item-qty">{item.quantity}</span>
                                <span className="odp-item-name">{item.product_name}</span>
                                <span className="odp-item-price">{(item.price * item.quantity).toFixed(2)}</span>
                                {onCancelItem && !item.isDeleted && (
                                  <button 
                                    className="odp-btn-cancel-item" 
                                    onClick={() => onCancelItem(order, idx)}
                                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 4px', marginLeft: 'auto' }}
                                    title="Eliminar producto"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </div>
                              {item.notes && (
                                <div className="odp-item-note">
                                  <StickyNote size={12} /> {item.notes}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Acciones Individuales del Pedido */}
                        {!isHistory && (
                          <div className="odp-actions" style={{ padding: 0, border: 'none', backgroundColor: 'transparent' }}>
                            <div className="odp-actions-main">
                              <select 
                                className="odp-btn odp-btn-status" 
                                value={order.status}
                                onChange={(e) => onStatusChange(order.id, e.target.value)}
                                style={{ flex: 1, padding: '8px 12px' }}
                              >
                                {Object.entries(orderStatuses).map(([key, status]) => (
                                  <option key={key} value={key}>{status.label}</option>
                                ))}
                              </select>
                              <button className="odp-btn odp-btn-payment" onClick={() => setPaymentViewOrders([order])}>
                                <DollarSign size={16} /> Pago
                              </button>
                            </div>

                            <div className="odp-actions-main" style={{ marginTop: '8px' }}>
                              <button className="odp-btn" style={{ flex: 1 }} onClick={() => onEdit(order)}>
                                Editar
                              </button>
                              <button className="odp-btn" style={{ flex: 1 }} onClick={() => onPrint('customer', order)}>
                                <Printer size={16} /> Imprimir
                              </button>
                            </div>

                            <div className="odp-actions-danger" style={{ marginTop: '12px' }}>
                              <button className="odp-btn-danger" onClick={() => onCancel(order.id)}>
                                Cancelar
                              </button>
                              <button className="odp-btn-danger" onClick={() => onDelete(order.id)}>
                                Eliminar
                              </button>
                            </div>
                          </div>
                        )}

                      </div>
                    )}
                  </div>
                );
              })}
              
              {/* Botón de Nueva Ronda dentro de la mesa */}
              {!isHistory && onNewOrderForTable && orders.length > 0 && (
                <button 
                  className="odp-btn" 
                  style={{ width: '100%', padding: '12px', justifyContent: 'center', border: '1px dashed var(--primary-color)', color: 'var(--primary-color)', backgroundColor: 'transparent' }}
                  onClick={() => onNewOrderForTable(orders[0])}
                >
                  <Plus size={16} /> Agregar nueva ronda (Nuevo Ticket)
                </button>
              )}
            </div>

            {/* Footer Global de la Mesa (Totales y Cobro Unificado) */}
            <div style={{ padding: '20px', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)', boxShadow: '0 -4px 12px rgba(0,0,0,0.05)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20px' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>TOTAL MESA</span>
                <span style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>MXN {totalTableAmount.toFixed(2)}</span>
              </div>

              <div style={{ display: 'flex', gap: '12px', flexDirection: 'column' }}>
                <button 
                  className="odp-btn" 
                  style={{ width: '100%', justifyContent: 'center', padding: '12px', backgroundColor: 'var(--text-primary)', color: 'white' }}
                  onClick={() => onPrintUnified(table, orders)}
                >
                  <Receipt size={18} /> Imprimir Cuenta Total (Unificada)
                </button>
                
                {!isHistory && (
                  <>
                    <button 
                      className="odp-btn" 
                      style={{ width: '100%', justifyContent: 'center', padding: '12px', backgroundColor: 'var(--success-color)', color: 'white', fontWeight: 600, fontSize: '1.1rem' }}
                      onClick={() => setPaymentViewOrders(orders)}
                    >
                      <CheckSquare size={18} /> Cobrar Mesa Completa
                    </button>
                    
                    {allPaidAndReady && (
                      <button 
                        className="odp-btn" 
                        style={{ width: '100%', justifyContent: 'center', padding: '12px', backgroundColor: '#3b82f6', color: 'white', fontWeight: 600, fontSize: '1.1rem' }}
                        onClick={() => onClearTable(table, orders)}
                      >
                        <CheckSquare size={18} /> Desalojar Mesa
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
